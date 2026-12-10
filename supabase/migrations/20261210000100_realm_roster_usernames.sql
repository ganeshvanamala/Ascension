-- Include the stable public username in Realm roster entries so in-world labels
-- and the registry board identify seekers consistently with their profile URL.
create or replace function public.realm_roster(p_client uuid) returns jsonb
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
    select m.user_id as id, m.client_id as session_id, p.username as username,
      a.appearance - 'name' as avatar,
      coalesce(nullif(a.appearance->>'name',''), s.data->>'displayName', p.username, 'Seeker') as name,
      s.id is not null as published
    from public.realm_memberships m join public.avatars a on a.owner_id = m.user_id
      join public.profiles p on p.id = m.user_id left join public.seeker_publications s on s.id = m.user_id
    where m.user_id <> caller and ascension_private.is_realm_member(m.user_id)
  ) q;
  select coalesce(jsonb_agg(to_jsonb(q)), '[]') into offline from (
    select s.id, s.username as username, s.appearance as avatar,
      coalesce(s.data->>'displayName', s.username, 'Seeker') as name, true as published
    from public.seeker_publications s join public.user_roles r on r.user_id = s.id
    where s.id <> caller and r.role = 'seeker' and not exists (
      select 1 from public.realm_memberships m where m.user_id = s.id and ascension_private.is_realm_member(m.user_id)
    )
    order by md5(s.id::text || current_date::text) limit npc_limit
  ) q;
  return jsonb_build_object('online', online, 'offline', offline);
end
$$;
