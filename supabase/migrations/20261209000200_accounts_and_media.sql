create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid unique references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.account_deletion_requests enable row level security;
revoke all on public.account_deletion_requests from public, anon, authenticated;

create function ascension_private.require_account() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := auth.uid();
begin
  if not ascension_private.active_account(caller) then
    raise exception 'An active, verified account is required' using errcode = '42501';
  end if;
  return caller;
end
$$;

create function ascension_private.safe_url(value text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(length(value) <= 2048 and value ~* '^https://[a-z0-9][a-z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:]<>"]*)?$'
    and strpos(value, chr(92)) = 0, false)
$$;

create function public.realm_settings() returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(s) - 'id' - 'singleton' - 'created_at' - 'updated_at' from public.platform_settings s where singleton
$$;

create function public.my_account() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'role', r.role, 'status', p.status, 'verified', u.email_confirmed_at is not null,
    'username', p.username, 'profile', p.data, 'visibility', p.visibility, 'avatar', a.appearance,
    'deletion_requested', exists (select 1 from public.account_deletion_requests d where d.requester_id = p.id))
  from public.profiles p join auth.users u on u.id = p.id
    join public.user_roles r on r.user_id = p.id join public.avatars a on a.owner_id = p.id
  where p.id = auth.uid()
$$;

create function public.save_seeker(p_username text, p_data jsonb, p_avatar jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := ascension_private.require_account();
  item record;
  field text;
  value jsonb;
begin
  if p_username is null or length(p_username) > 24 or jsonb_typeof(p_data) is distinct from 'object'
    or octet_length(p_data::text) > 32000 or jsonb_typeof(p_avatar) is distinct from 'object'
    or octet_length(p_avatar::text) > 700 then
    raise exception 'Invalid Seeker profile' using errcode = '22023';
  end if;
  for item in select * from jsonb_each(p_data) loop
    field := item.key;
    value := item.value;
    if field in ('education','skills','projects','experience','achievements','leadership','links') then
      if jsonb_typeof(value) <> 'array' or jsonb_array_length(value) > 16 then raise exception 'Invalid list: %', field; end if;
      if exists (select 1 from jsonb_array_elements(value) e(v) where jsonb_typeof(v) <> 'string'
        or length(v #>> '{}') > case when field = 'links' then 2048 else 300 end
        or (field = 'links' and not ascension_private.safe_url(v #>> '{}'))) then raise exception 'Invalid list entry: %', field; end if;
    elsif field in ('displayName','headline','bio','organization','aspirations','github','linkedin','photo') then
      if jsonb_typeof(value) <> 'string' or length(value #>> '{}') > (case when field in ('bio','aspirations') then 2400
        when field in ('github','linkedin') then 2048 else 160 end) then raise exception 'Invalid field: %', field; end if;
      if field in ('github','linkedin') and (value #>> '{}') <> '' and not ascension_private.safe_url(value #>> '{}') then
        raise exception 'Professional links must use HTTPS';
      end if;
      if field = 'photo' and (value #>> '{}') <> '' and not exists (
        select 1 from public.media_assets where bucket = 'ascension-photos' and owner_id = caller and 'storage:' || path = (value #>> '{}')
      ) then raise exception 'Profile photo is unavailable'; end if;
    else
      raise exception 'Unknown Seeker field: %', field;
    end if;
  end loop;
  if p_avatar - array['name','robe','cloak','accent','preset']::text[] <> '{}'::jsonb or
    coalesce(length(p_avatar->>'name'), 61) > 60 or
    coalesce(p_avatar->>'robe','') !~ '^#[0-9a-fA-F]{6}$' or coalesce(p_avatar->>'cloak','') !~ '^#[0-9a-fA-F]{6}$'
    or coalesce(p_avatar->>'accent','') not in ('gold','silver','jade')
    or coalesce(p_avatar->>'preset','') not in ('pilgrim','scribe','warden') then
    raise exception 'Invalid avatar appearance';
  end if;
  update public.profiles set username = lower(trim(p_username)), data = p_data where id = caller;
  update public.avatars set appearance = p_avatar where owner_id = caller;
  return public.my_account();
end
$$;

create function public.publish_seeker(p_publish boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := ascension_private.require_account();
  proposal public.profiles;
begin
  select * into proposal from public.profiles where id = caller for update;
  if p_publish then
    if proposal.visibility = 'hidden' then raise exception 'This profile is under moderation' using errcode = '42501'; end if;
    if proposal.username is null or nullif(trim(proposal.data->>'displayName'), '') is null then
      raise exception 'A username and display name are required';
    end if;
    if coalesce(proposal.data->>'photo', '') <> '' and not exists (
      select 1 from public.media_assets where owner_id = caller and 'storage:' || path = proposal.data->>'photo' and bucket = 'ascension-photos'
    ) then raise exception 'Replace the missing profile photo before publishing'; end if;
    insert into public.seeker_publications(id, username, data, appearance)
      select caller, proposal.username, proposal.data, appearance - 'name' from public.avatars where owner_id = caller
      on conflict (id) do update set username = excluded.username, data = excluded.data, appearance = excluded.appearance;
    update public.profiles set visibility = 'published' where id = caller;
  else
    delete from public.seeker_publications where id = caller;
    update public.profiles set visibility = 'private' where id = caller and visibility <> 'hidden';
  end if;
  update public.media_assets set published = coalesce(p_publish and 'storage:' || path = proposal.data->>'photo', false)
    where owner_id = caller and bucket = 'ascension-photos';
  return public.my_account();
end
$$;

create function public.delete_my_seeker_profile() returns void
language plpgsql security definer set search_path = '' as $$
declare caller uuid := ascension_private.require_account();
begin
  perform public.publish_seeker(false);
  update public.profiles set username = null, data = '{}' where id = caller;
  update public.avatars set appearance = '{"name":"","robe":"#443444","cloak":"#232838","accent":"gold","preset":"pilgrim"}' where owner_id = caller;
end
$$;

create function public.request_account_deletion() returns void
language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid();
begin
  if caller is null or not exists (select 1 from public.profiles where id = caller) then
    raise exception 'An account is required' using errcode = '42501';
  end if;
  insert into public.account_deletion_requests(requester_id) values (caller) on conflict (requester_id) do nothing;
end
$$;

create function public.report_seeker(p_subject uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare caller uuid := ascension_private.require_account();
begin
  if caller = p_subject or not exists (select 1 from public.seeker_publications where id = p_subject) then
    raise exception 'This profile cannot be reported';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(caller::text, 62182));
  if (select count(*) from public.reports where reporter_id = caller and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Please wait before sending another report';
  end if;
  insert into public.reports(reporter_id, subject_id, reason) values (caller, p_subject, trim(p_reason))
    on conflict (reporter_id, subject_id) where status = 'open' do nothing;
end
$$;

create function public.creator_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform ascension_private.require_admin();
  return jsonb_build_object(
    'seekers', (select count(*) from public.user_roles where role = 'seeker'),
    'published_seekers', (select count(*) from public.seeker_publications s join public.user_roles r on r.user_id = s.id where r.role = 'seeker'),
    'online', (select count(*) from public.realm_memberships where expires_at > now()),
    'publication', (select jsonb_build_object('revision', draft_revision, 'date', updated_at) from public.portfolio_publications where slug = 'owner'),
    'audit', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (
      select actor_id, target_id, action, created_at from public.audit_logs order by created_at desc limit 25
    ) q)
  );
end
$$;

create function public.creator_seekers(p_query text default '') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform ascension_private.require_admin();
  return coalesce((select jsonb_agg(to_jsonb(q)) from (
    select p.id, p.username, p.status, p.visibility, p.created_at, s.data as published,
      d.created_at as deletion_requested_at
    from public.profiles p join public.user_roles r on r.user_id = p.id
      left join public.seeker_publications s on s.id = p.id
      left join public.account_deletion_requests d on d.requester_id = p.id
    where r.role = 'seeker' and (coalesce(p_query, '') = ''
      or strpos(lower(coalesce(p.username, '') || ' ' || coalesce(s.data->>'displayName', '') || ' ' || p.id::text), lower(left(p_query, 100))) > 0)
    order by p.created_at desc limit 100
  ) q), '[]');
end
$$;

create function public.creator_reports() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform ascension_private.require_admin();
  return coalesce((select jsonb_agg(to_jsonb(q)) from (
    select id, subject_id, reason, status, created_at from public.reports order by (status = 'open') desc, created_at desc limit 100
  ) q), '[]');
end
$$;

create function public.review_report(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform ascension_private.require_admin();
  if coalesce(p_status,'') not in ('resolved','dismissed') then raise exception 'Invalid report decision'; end if;
  update public.reports set status = p_status where id = p_id and status = 'open';
  if not found then raise exception 'Open report not found'; end if;
  perform ascension_private.audit('report.' || p_status, p_id);
end
$$;

create function public.moderate_seeker(p_id uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform ascension_private.require_admin();
  if not exists (select 1 from public.user_roles where user_id = p_id and role = 'seeker') then raise exception 'Seeker not found'; end if;
  if coalesce(p_action, '') not in ('hide','suspend','restore','remove_public') then raise exception 'Invalid moderation action'; end if;
  update public.profiles set visibility = case when p_action in ('hide','suspend','remove_public') then 'hidden' else 'private' end,
    status = case when p_action = 'suspend' then 'suspended' when p_action = 'restore' then 'active' else status end
    where id = p_id;
  delete from public.seeker_publications where id = p_id;
  update public.media_assets set published = false where owner_id = p_id and bucket = 'ascension-photos';
  if p_action = 'suspend' then delete from public.realm_memberships where user_id = p_id; end if;
  perform ascension_private.audit('seeker.' || p_action, p_id);
end
$$;

create function public.save_platform_settings(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform ascension_private.require_admin();
  update public.platform_settings set online_enabled = (p_settings->>'online_enabled')::boolean,
    maintenance = (p_settings->>'maintenance')::boolean, registration_enabled = (p_settings->>'registration_enabled')::boolean,
    max_seekers = (p_settings->>'max_seekers')::int, max_npcs = (p_settings->>'max_npcs')::int,
    lease_seconds = (p_settings->>'lease_seconds')::int, announcement = trim(p_settings->>'announcement')
    where singleton;
  perform ascension_private.audit('settings.updated');
  return public.realm_settings();
end
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('ascension-media','ascension-media',false,8388608,array['image/jpeg','image/png','image/webp','application/pdf']),
  ('ascension-photos','ascension-photos',false,2097152,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create function ascension_private.can_upload(b text, object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select ascension_private.active_account(auth.uid()) and split_part(object_name, '/', 1) = auth.uid()::text
    and object_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$'
    and ((b = 'ascension-media' and ascension_private.is_admin()) or (b = 'ascension-photos' and object_name !~ '\.pdf$'))
    and (select count(*) from storage.objects where bucket_id = b and split_part(name, '/', 1) = auth.uid()::text)
      < case when b = 'ascension-media' then 150 else 8 end
$$;

create function ascension_private.can_read_media(b text, object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select b in ('ascension-media','ascension-photos') and (
    (ascension_private.active_account(auth.uid()) and split_part(object_name, '/', 1) = auth.uid()::text)
    or exists (select 1 from public.media_assets where bucket = b and path = object_name and published)
  )
$$;

create function ascension_private.can_remove_media(b text, object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select b in ('ascension-media','ascension-photos') and ascension_private.active_account(auth.uid())
    and split_part(object_name, '/', 1) = auth.uid()::text
    and not exists (select 1 from public.media_assets where bucket = b and path = object_name and published)
$$;

create policy ascension_storage_upload on storage.objects for insert to authenticated
  with check (ascension_private.can_upload(bucket_id, name));
create policy ascension_storage_read on storage.objects for select to anon, authenticated
  using (ascension_private.can_read_media(bucket_id, name));
create policy ascension_storage_delete on storage.objects for delete to authenticated
  using (ascension_private.can_remove_media(bucket_id, name));

create function public.register_media(p_bucket text, p_path text, p_label text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := ascension_private.require_account();
  attributes jsonb;
  asset public.media_assets;
begin
  if split_part(p_path, '/', 1) is distinct from caller::text or
    not (p_bucket = 'ascension-photos' or (p_bucket = 'ascension-media' and ascension_private.is_admin())) then
    raise exception 'Media ownership required' using errcode = '42501';
  end if;
  select metadata into strict attributes from storage.objects where bucket_id = p_bucket and name = p_path;
  insert into public.media_assets(owner_id, bucket, path, label, mime, size_bytes)
    values (caller, p_bucket, p_path, trim(p_label), attributes->>'mimetype', (attributes->>'size')::integer)
    on conflict (path) do update set label = excluded.label returning * into asset;
  if p_bucket = 'ascension-media' then perform ascension_private.audit('media.uploaded', asset.id); end if;
  return to_jsonb(asset);
end
$$;

create function public.my_media(p_bucket text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(m) order by created_at desc), '[]') from public.media_assets m
  where m.owner_id = auth.uid() and m.bucket = p_bucket and ascension_private.active_account(auth.uid())
$$;

create function public.forget_media(p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := ascension_private.require_account();
  removed public.media_assets;
begin
  delete from public.media_assets m where owner_id = caller and path = p_path and not published
    and not exists (select 1 from storage.objects o where o.bucket_id = m.bucket and o.name = m.path)
    returning m.* into removed;
  if removed.bucket = 'ascension-media' then perform ascension_private.audit('media.removed', removed.id); end if;
end
$$;

grant usage on schema ascension_private to anon, authenticated;
revoke all on all functions in schema ascension_private from public, anon, authenticated;
grant execute on function ascension_private.can_read_media(text,text) to anon, authenticated;
grant execute on function ascension_private.can_upload(text,text), ascension_private.can_remove_media(text,text) to authenticated;

revoke all on function public.realm_settings(), public.my_account(), public.save_seeker(text,jsonb,jsonb), public.publish_seeker(boolean),
  public.delete_my_seeker_profile(), public.request_account_deletion(), public.report_seeker(uuid,text),
  public.creator_overview(), public.creator_seekers(text), public.creator_reports(), public.review_report(uuid,text),
  public.moderate_seeker(uuid,text), public.save_platform_settings(jsonb), public.register_media(text,text,text),
  public.my_media(text), public.forget_media(text) from public, anon, authenticated;
grant execute on function public.realm_settings() to anon, authenticated;
grant execute on function public.my_account(), public.save_seeker(text,jsonb,jsonb), public.publish_seeker(boolean),
  public.delete_my_seeker_profile(), public.request_account_deletion(), public.report_seeker(uuid,text),
  public.creator_overview(), public.creator_seekers(text), public.creator_reports(), public.review_report(uuid,text),
  public.moderate_seeker(uuid,text), public.save_platform_settings(jsonb), public.register_media(text,text,text),
  public.my_media(text), public.forget_media(text) to authenticated;
