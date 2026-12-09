create table ascension_private.owner_invite (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);
revoke all on ascension_private.owner_invite from public, anon, authenticated;

create function public.stage_owner_invite(p_user uuid, p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  identity auth.users;
begin
  select * into strict identity from auth.users where id = p_user and lower(email) = lower(trim(p_email)) for update;
  perform pg_advisory_xact_lock(738120);
  if exists (select 1 from public.user_roles where role = 'admin') then
    raise exception 'The owner is already provisioned' using errcode = '42501';
  end if;
  if identity.email_confirmed_at is not null then
    perform ascension_private.bootstrap_owner(identity.email);
    return 'provisioned';
  end if;
  insert into ascension_private.owner_invite(user_id, email) values (p_user, lower(identity.email))
    on conflict (singleton) do nothing;
  if not exists (select 1 from ascension_private.owner_invite where user_id = p_user and email = lower(identity.email)) then
    raise exception 'A different owner invitation is already staged';
  end if;
  return 'awaiting_verification';
end
$$;

create function ascension_private.complete_owner_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null and exists (
    select 1 from ascension_private.owner_invite where user_id = new.id and email = lower(new.email)
  ) then
    perform ascension_private.bootstrap_owner(new.email);
    delete from ascension_private.owner_invite where user_id = new.id;
  end if;
  return new;
end
$$;
create trigger ascension_confirm_owner after update of email_confirmed_at on auth.users for each row
  execute function ascension_private.complete_owner_invite();
revoke all on function ascension_private.complete_owner_invite() from public, anon, authenticated;
revoke all on function public.stage_owner_invite(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.stage_owner_invite(uuid,text) to service_role;
