create schema if not exists ascension_private;
revoke all on schema ascension_private from public;

create table public.platform_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  online_enabled boolean not null default false,
  maintenance boolean not null default false,
  registration_enabled boolean not null default true,
  max_seekers integer not null default 8 check (max_seekers between 2 and 16),
  max_npcs integer not null default 4 check (max_npcs between 0 and 8),
  lease_seconds integer not null default 45 check (lease_seconds between 30 and 90),
  announcement text not null default '' check (char_length(announcement) <= 350),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.platform_settings default values;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text check (
    username ~ '^[a-z0-9][a-z0-9_]{2,23}$'
    and username not in ('admin','account','api','archive','archives','assets','auth','callback','creator','dashboard',
      'ganesh','ganeshvanamala','help','home','login','logout','me','online','portfolio','privacy','profile','public',
      'recovery','realm','register','resume','root','sanctum','seeker','settings','signin','signup','storage','support','www')
  ),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 32000),
  visibility text not null default 'private' check (visibility in ('private','published','hidden')),
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_username_unique on public.profiles (lower(username)) where username is not null;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role text not null default 'seeker' check (role in ('seeker', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index user_roles_single_admin on public.user_roles (role) where role = 'admin';

create table public.avatars (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  appearance jsonb not null default '{"name":"","robe":"#443444","cloak":"#232838","accent":"gold","preset":"pilgrim"}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.seeker_publications (
  id uuid primary key references public.profiles(id) on delete cascade,
  username text not null,
  data jsonb not null,
  appearance jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.portfolios (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug = 'owner'),
  owner_id uuid references auth.users(id) on delete set null,
  profile jsonb not null default '{}',
  highlight jsonb,
  archives jsonb not null default '{}',
  revision integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.portfolios (slug) values ('owner');

do $sections$
declare
  section text;
begin
  foreach section in array array['education','projects','experience','skills','achievements','leadership','vision'] loop
    execute format('create table public.%I (
      id uuid primary key default gen_random_uuid(),
      portfolio_id uuid not null references public.portfolios(id) on delete cascade,
      entry_key text not null check (length(entry_key) between 1 and 110),
      kind text not null check (kind in (''entry'',''group'',''project'')),
      content jsonb not null check (jsonb_typeof(content) = ''object''),
      display_order integer not null check (display_order between 0 and 500),
      visible boolean not null default true,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      unique (portfolio_id, entry_key)
    )', section);
    execute format('create index on public.%I (portfolio_id, display_order)', section);
  end loop;
end
$sections$;

create table public.portfolio_publications (
  id uuid primary key references public.portfolios(id) on delete cascade,
  slug text not null unique check (slug = 'owner'),
  content jsonb not null,
  draft_revision integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  bucket text not null check (bucket in ('ascension-media', 'ascension-photos')),
  path text not null unique check (path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$'),
  label text not null check (char_length(label) between 1 and 120),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes integer not null check (size_bytes between 1 and 8388608),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (split_part(path, '/', 1) = owner_id::text)
);
create index media_assets_owner on public.media_assets(owner_id, created_at desc);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  subject_id uuid references public.profiles(id) on delete set null,
  reason text not null check (char_length(reason) between 8 and 500),
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reporter_id is distinct from subject_id or reporter_id is null)
);
create index reports_queue on public.reports(status, created_at desc);
create index reports_rate on public.reports(reporter_id, created_at desc);
create unique index reports_open_pair on public.reports(reporter_id, subject_id) where status = 'open';

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  target_id uuid,
  action text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audit_logs_recent on public.audit_logs(created_at desc);

create table public.realm_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  client_id uuid not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index realm_memberships_expiry on public.realm_memberships(expires_at);

create function ascension_private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end
$$;

do $security$
declare
  relation text;
begin
  foreach relation in array array['profiles','user_roles','avatars','seeker_publications','portfolios','education',
    'projects','experience','skills','achievements','leadership','vision','portfolio_publications','media_assets',
    'reports','audit_logs','platform_settings','realm_memberships'] loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on table public.%I from anon, authenticated, public', relation);
    execute format('create trigger updated_at before update on public.%I for each row execute function ascension_private.touch_updated_at()', relation);
  end loop;
end
$security$;

grant select on public.portfolio_publications, public.seeker_publications to anon, authenticated;
create policy portfolio_published_read on public.portfolio_publications for select to anon, authenticated using (true);
create policy seeker_published_read on public.seeker_publications for select to anon, authenticated using (true);

create function ascension_private.create_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not (select registration_enabled from public.platform_settings where singleton) then
    raise exception 'Visitor registration is closed' using errcode = '42501';
  end if;
  insert into public.profiles(id) values (new.id);
  insert into public.user_roles(user_id) values (new.id);
  insert into public.avatars(owner_id) values (new.id);
  return new;
end
$$;
create trigger ascension_create_account after insert on auth.users for each row execute function ascension_private.create_account();

insert into public.profiles(id) select id from auth.users on conflict do nothing;
insert into public.user_roles(user_id) select id from public.profiles on conflict do nothing;
insert into public.avatars(owner_id) select id from public.profiles on conflict do nothing;

create function ascension_private.active_account(who uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p join auth.users u on u.id = p.id
    where p.id = who and p.status = 'active' and u.email_confirmed_at is not null
  )
$$;

create function ascension_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select ascension_private.active_account(auth.uid()) and exists (
    select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'
  )
$$;

create function ascension_private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not ascension_private.is_admin() then raise exception 'Creator access required' using errcode = '42501'; end if;
end
$$;

create function ascension_private.audit(action_name text, target uuid default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_logs(actor_id, target_id, action) values (auth.uid(), target, action_name)
$$;

create function ascension_private.bootstrap_owner(owner_email text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  owner_user uuid;
begin
  perform pg_advisory_xact_lock(738120);
  select id into strict owner_user from auth.users where lower(email) = lower(trim(owner_email)) and email_confirmed_at is not null;
  if exists (select 1 from public.user_roles where role = 'admin') then
    raise exception 'The owner is already provisioned' using errcode = '42501';
  end if;
  if not ascension_private.active_account(owner_user) then raise exception 'The owner must be active and verified'; end if;
  update public.user_roles set role = 'admin' where user_id = owner_user;
  update public.portfolios set owner_id = owner_user where slug = 'owner';
  insert into public.audit_logs(actor_id, target_id, action) values (owner_user, owner_user, 'owner.provisioned');
  return owner_user;
end
$$;

revoke all on all functions in schema ascension_private from public, anon, authenticated;
