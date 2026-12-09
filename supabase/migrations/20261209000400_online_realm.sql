create function ascension_private.is_realm_member(who uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select ascension_private.active_account(who)
    and exists (select 1 from public.platform_settings where singleton and online_enabled and not maintenance)
    and exists (select 1 from public.realm_memberships where user_id = who and expires_at > now())
$$;

create function public.join_realm(p_client uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := ascension_private.require_account();
  settings public.platform_settings;
  existing uuid;
begin
  if p_client is null then raise exception 'A session identifier is required'; end if;
  perform pg_advisory_xact_lock(756012);
  select * into strict settings from public.platform_settings where singleton;
  if not settings.online_enabled or settings.maintenance then raise exception 'The Online Realm is unavailable' using errcode = '42501'; end if;
  delete from public.realm_memberships where expires_at <= now();
  select client_id into existing from public.realm_memberships where user_id = caller;
  if existing is not null and existing <> p_client then raise exception 'This account already has an active Realm session'; end if;
  if existing is null and (select count(*) from public.realm_memberships) >= settings.max_seekers then raise exception 'The courtyard is full'; end if;
  insert into public.realm_memberships(user_id, client_id, expires_at)
    values(caller, p_client, now() + make_interval(secs => settings.lease_seconds))
    on conflict (user_id) do update set expires_at = excluded.expires_at;
  return public.realm_settings();
end
$$;

create function public.leave_realm(p_client uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.realm_memberships where user_id = auth.uid() and client_id = p_client
$$;

create function public.realm_roster(p_client uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  npc_limit integer;
  online jsonb;
  offline jsonb;
begin
  if not ascension_private.is_realm_member(caller) or not exists (
    select 1 from public.realm_memberships where user_id = caller and client_id = p_client and expires_at > now()
  ) then raise exception 'An active Realm session is required' using errcode = '42501'; end if;
  select max_npcs into npc_limit from public.platform_settings where singleton;
  select coalesce(jsonb_agg(to_jsonb(q)), '[]') into online from (
    select m.user_id as id, m.client_id as session_id, a.appearance - 'name' as avatar,
      coalesce(nullif(a.appearance->>'name',''), s.data->>'displayName', 'Seeker') as name, s.id is not null as published
    from public.realm_memberships m join public.avatars a on a.owner_id = m.user_id
      join public.profiles p on p.id = m.user_id left join public.seeker_publications s on s.id = m.user_id
    where m.expires_at > now() and p.status = 'active' and m.user_id <> caller
  ) q;
  select coalesce(jsonb_agg(to_jsonb(q)), '[]') into offline from (
    select s.id, s.appearance as avatar, s.data->>'displayName' as name, true as published
    from public.seeker_publications s join public.user_roles r on r.user_id = s.id
    where s.id <> caller and r.role = 'seeker' and not exists (
      select 1 from public.realm_memberships m where m.user_id = s.id and m.expires_at > now()
    )
    order by md5(s.id::text || current_date::text) limit npc_limit
  ) q;
  return jsonb_build_object('online', online, 'offline', offline);
end
$$;

create function ascension_private.realm_realtime_permission(topic text, extension_name text, sending boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select ascension_private.is_realm_member(auth.uid()) and (
    (topic = 'ascension:presence' and extension_name = 'presence')
    or (topic ~ '^ascension:move:[0-9a-f-]{36}$' and extension_name = 'broadcast'
      and (not sending or topic = 'ascension:move:' || auth.uid()::text))
  )
$$;

create policy ascension_realtime_receive on realtime.messages for select to authenticated
  using (ascension_private.realm_realtime_permission(realtime.topic(), extension, false));
create policy ascension_realtime_send on realtime.messages for insert to authenticated
  with check (ascension_private.realm_realtime_permission(realtime.topic(), extension, true));

revoke all on function ascension_private.is_realm_member(uuid), ascension_private.realm_realtime_permission(text,text,boolean),
  public.join_realm(uuid), public.leave_realm(uuid), public.realm_roster(uuid) from public, anon, authenticated;
grant execute on function ascension_private.realm_realtime_permission(text,text,boolean),
  public.join_realm(uuid), public.leave_realm(uuid), public.realm_roster(uuid) to authenticated;
