-- Phase 9A.2: server-authorized portfolio visibility and mutual friendships.
-- Existing published profiles become Public; private drafts remain Private.
alter table public.profiles drop constraint if exists profiles_visibility_check;
alter table public.profiles add constraint profiles_visibility_check
  check (visibility in ('private','public','friends','published','hidden'));
update public.profiles set visibility = 'public' where visibility = 'published';
alter table public.profiles drop constraint profiles_visibility_check;
alter table public.profiles add constraint profiles_visibility_check
  check (visibility in ('private','public','friends','hidden'));

create or replace function public.publish_seeker(p_publish boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := ascension_private.require_account();
  proposal public.profiles;
begin
  if p_publish and not ascension_private.is_realm_member(caller) then raise exception 'An active Online Realm session is required' using errcode = '42501'; end if;
  select * into proposal from public.profiles where id = caller for update;
  if p_publish then
    if proposal.visibility = 'hidden' then raise exception 'This profile is under moderation' using errcode = '42501'; end if;
    if proposal.username is null or nullif(trim(proposal.data->>'displayName'), '') is null then raise exception 'A username and display name are required'; end if;
    if coalesce(proposal.data->>'photo', '') <> '' and not exists (
      select 1 from public.media_assets where owner_id = caller and 'storage:' || path = proposal.data->>'photo' and bucket = 'ascension-photos'
    ) then raise exception 'Replace the missing profile photo before publishing'; end if;
    insert into public.seeker_publications(id, username, data, appearance)
      select caller, proposal.username, proposal.data, appearance - 'name' from public.avatars where owner_id = caller
      on conflict (id) do update set username = excluded.username, data = excluded.data, appearance = excluded.appearance;
    update public.profiles set visibility = 'public' where id = caller;
  else
    delete from public.seeker_publications where id = caller;
    update public.profiles set visibility = 'private' where id = caller and visibility <> 'hidden';
  end if;
  update public.media_assets set published = coalesce(p_publish and 'storage:' || path = proposal.data->>'photo', false)
    where owner_id = caller and bucket = 'ascension-photos';
  return public.my_account();
end
$$;

create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
create index friend_requests_incoming on public.friend_requests(addressee_id, status, created_at desc);
create index friend_requests_outgoing on public.friend_requests(requester_id, status, created_at desc);
create unique index friend_requests_pending_pair on public.friend_requests(requester_id, addressee_id) where status = 'pending';

create table public.friendships (
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);
create index friendships_user_b on public.friendships(user_b, created_at desc);

create table public.friend_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.friend_blocks enable row level security;
revoke all on table public.friend_requests, public.friendships, public.friend_blocks from anon, authenticated, public;
create trigger updated_at before update on public.friend_requests for each row execute function ascension_private.touch_updated_at();

create or replace function ascension_private.are_friends(first uuid, second uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select first is not null and second is not null and exists (
    select 1 from public.friendships f
    where (f.user_a = least(first, second) and f.user_b = greatest(first, second))
  )
$$;

create or replace function ascension_private.is_blocked(first uuid, second uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select first is not null and second is not null and exists (
    select 1 from public.friend_blocks b
    where (b.blocker_id = first and b.blocked_id = second)
       or (b.blocker_id = second and b.blocked_id = first)
  )
$$;

create or replace function ascension_private.can_view_portfolio(owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = owner and p.status = 'active' and (
      p.id = auth.uid()
      or p.visibility = 'public'
      or (p.visibility = 'friends' and ascension_private.active_account(auth.uid())
        and ascension_private.are_friends(auth.uid(), p.id)
        and not ascension_private.is_blocked(auth.uid(), p.id))
    )
  )
$$;

drop policy if exists seeker_published_read on public.seeker_publications;
create policy seeker_authorized_read on public.seeker_publications for select to anon, authenticated
  using (ascension_private.can_view_portfolio(id));

create or replace function public.portfolio_access(p_username text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object(
    'found', true, 'username', p.username, 'visibility', p.visibility,
    'allowed', ascension_private.can_view_portfolio(p.id),
    'requires_auth', p.visibility <> 'public' and auth.uid() is null
  ) from public.profiles p where lower(p.username) = lower(trim(p_username))), jsonb_build_object('found', false))
$$;

create or replace function public.preview_seeker_journey(p_username text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := ascension_private.require_account();
begin
  return (select jsonb_build_object('id', p.id, 'data', p.data, 'appearance', a.appearance, 'updated_at', p.updated_at)
    from public.profiles p left join public.avatars a on a.owner_id = p.id
    where p.username = p_username and ascension_private.can_view_portfolio(p.id));
end
$$;

create or replace function public.seeker_identity(p_subject uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := auth.uid(); result jsonb;
begin
  select jsonb_build_object(
    'id', p.id, 'username', p.username,
    'displayName', coalesce(nullif(p.data->>'displayName',''), p.username),
    'visibility', p.visibility,
    'status', case when ascension_private.are_friends(caller, p.id) then 'friends'
      when exists (select 1 from public.friend_requests r where r.requester_id = caller and r.addressee_id = p.id and r.status = 'pending') then 'outgoing'
      when exists (select 1 from public.friend_requests r where r.requester_id = p.id and r.addressee_id = caller and r.status = 'pending') then 'incoming'
      when ascension_private.is_blocked(caller, p.id) then 'blocked' else 'none' end,
    'online', exists (select 1 from public.realm_memberships m where m.user_id = p.id and m.expires_at > now())
  ) into result
  from public.profiles p join public.user_roles r on r.user_id = p.id
  where p.id = p_subject and r.role = 'seeker' and p.status = 'active' and p.username is not null and p.id <> caller;
  return coalesce(result, '{}'::jsonb);
end
$$;

create or replace function public.search_seekers(p_query text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := ascension_private.require_account();
begin
  return coalesce((select jsonb_agg(to_jsonb(q) order by q.username) from (
    select p.id, p.username, coalesce(nullif(p.data->>'displayName',''), p.username) as display_name,
      p.visibility,
      case when ascension_private.are_friends(caller, p.id) then 'friends'
        when ascension_private.is_blocked(caller, p.id) then 'blocked'
        when exists (select 1 from public.friend_requests r where r.requester_id = caller and r.addressee_id = p.id and r.status = 'pending') then 'outgoing'
        when exists (select 1 from public.friend_requests r where r.requester_id = p.id and r.addressee_id = caller and r.status = 'pending') then 'incoming'
        else 'none' end as relationship,
      exists (select 1 from public.realm_memberships m where m.user_id = p.id and m.expires_at > now()) as online
    from public.profiles p join public.user_roles r on r.user_id = p.id
    where p.id <> caller and p.status = 'active' and p.username is not null
      and lower(p.username) like '%' || lower(left(trim(p_query), 30)) || '%'
    order by p.username limit 20
  ) q), '[]'::jsonb);
end
$$;

create or replace function public.my_friend_requests() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'incoming', coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc) from (
      select r.id, r.requester_id as user_id, p.username, coalesce(nullif(p.data->>'displayName',''), p.username) as display_name, r.created_at
      from public.friend_requests r join public.profiles p on p.id = r.requester_id
      where r.addressee_id = auth.uid() and r.status = 'pending'
    ) q), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc) from (
      select r.id, r.addressee_id as user_id, p.username, coalesce(nullif(p.data->>'displayName',''), p.username) as display_name, r.created_at
      from public.friend_requests r join public.profiles p on p.id = r.addressee_id
      where r.requester_id = auth.uid() and r.status = 'pending'
    ) q), '[]'::jsonb)
  )
$$;

create or replace function public.my_friends() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(q) order by q.username), '[]'::jsonb) from (
    select p.id, p.username, coalesce(nullif(p.data->>'displayName',''), p.username) as display_name,
      exists (select 1 from public.realm_memberships m where m.user_id = p.id and m.expires_at > now()) as online,
      p.visibility
    from public.friendships f join public.profiles p on p.id = case when f.user_a = auth.uid() then f.user_b else f.user_a end
    where f.user_a = auth.uid() or f.user_b = auth.uid()
  ) q
$$;

create or replace function public.send_friend_request(p_subject uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare caller uuid := ascension_private.require_account(); result public.friend_requests;
begin
  if caller = p_subject or not exists (select 1 from public.profiles where id = p_subject and status = 'active') then
    raise exception 'That Seeker cannot receive a request' using errcode = '22023';
  end if;
  if ascension_private.is_blocked(caller, p_subject) or ascension_private.are_friends(caller, p_subject) then
    raise exception 'A friendship already exists or access is blocked' using errcode = '42501';
  end if;
  if (select count(*) from public.friend_requests where requester_id = caller and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Please wait before sending more requests' using errcode = '42900';
  end if;
  if exists (select 1 from public.friend_requests where requester_id = caller and addressee_id = p_subject and status = 'pending') then
    raise exception 'Friend request already sent' using errcode = '23505';
  end if;
  if exists (select 1 from public.friend_requests where requester_id = p_subject and addressee_id = caller and status = 'pending') then
    raise exception 'This Seeker has already requested you' using errcode = '22023';
  end if;
  insert into public.friend_requests(requester_id, addressee_id) values (caller, p_subject) returning * into result;
  return jsonb_build_object('id', result.id, 'status', result.status);
end
$$;

create or replace function public.cancel_friend_request(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.friend_requests set status = 'cancelled' where id = p_request and requester_id = auth.uid() and status = 'pending';
end
$$;

create or replace function public.respond_friend_request(p_request uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare request public.friend_requests; first_user uuid; second_user uuid;
begin
  select * into request from public.friend_requests where id = p_request and addressee_id = auth.uid() and status = 'pending' for update;
  if not found then raise exception 'Friend request is no longer available' using errcode = '42501'; end if;
  update public.friend_requests set status = case when p_accept then 'accepted' else 'declined' end where id = p_request;
  if p_accept then
    first_user := least(request.requester_id, request.addressee_id); second_user := greatest(request.requester_id, request.addressee_id);
    insert into public.friendships(user_a, user_b) values (first_user, second_user) on conflict do nothing;
  end if;
end
$$;

create or replace function public.remove_friend(p_subject uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships where user_a = least(auth.uid(), p_subject) and user_b = greatest(auth.uid(), p_subject);
end
$$;

create or replace function public.block_seeker(p_subject uuid, p_block boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() = p_subject then raise exception 'You cannot block yourself' using errcode = '22023'; end if;
  if p_block then
    insert into public.friend_blocks(blocker_id, blocked_id) values (auth.uid(), p_subject) on conflict do nothing;
    delete from public.friendships where user_a = least(auth.uid(), p_subject) and user_b = greatest(auth.uid(), p_subject);
    update public.friend_requests set status = 'declined' where status = 'pending' and ((requester_id = auth.uid() and addressee_id = p_subject) or (requester_id = p_subject and addressee_id = auth.uid()));
  else delete from public.friend_blocks where blocker_id = auth.uid() and blocked_id = p_subject;
  end if;
end
$$;

create or replace function public.set_seeker_visibility(p_visibility text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare caller uuid := ascension_private.require_account();
begin
  if p_visibility not in ('public','friends','private') then raise exception 'Choose Public, Friends Only or Private' using errcode = '22023'; end if;
  if exists (select 1 from public.profiles where id = caller and visibility = 'hidden') then raise exception 'This profile is under moderation' using errcode = '42501'; end if;
  if p_visibility <> 'private' and not exists (select 1 from public.seeker_publications where id = caller) then
    raise exception 'Publish your portfolio before changing its visibility' using errcode = '42501';
  end if;
  update public.profiles set visibility = p_visibility where id = caller;
  update public.media_assets m set published = p_visibility <> 'private' and m.bucket = 'ascension-photos' and exists (
    select 1 from public.seeker_publications s where s.id = caller and 'storage:' || m.path = s.data->>'photo'
  ) where owner_id = caller;
  return public.my_account();
end
$$;

revoke all on function public.portfolio_access(text), public.seeker_identity(uuid) from public;
grant execute on function public.portfolio_access(text), public.seeker_identity(uuid) to anon, authenticated;
revoke all on function public.search_seekers(text), public.my_friend_requests(), public.my_friends(), public.send_friend_request(uuid),
  public.cancel_friend_request(uuid), public.respond_friend_request(uuid,boolean), public.remove_friend(uuid), public.block_seeker(uuid,boolean),
  public.set_seeker_visibility(text) from public, anon, authenticated;
grant execute on function public.search_seekers(text), public.my_friend_requests(), public.my_friends(), public.send_friend_request(uuid),
  public.cancel_friend_request(uuid), public.respond_friend_request(uuid,boolean), public.remove_friend(uuid), public.block_seeker(uuid,boolean),
  public.set_seeker_visibility(text) to authenticated;
grant execute on function ascension_private.are_friends(uuid,uuid), ascension_private.is_blocked(uuid,uuid), ascension_private.can_view_portfolio(uuid) to anon, authenticated;

-- Replace the old unrestricted storage read predicate with portfolio authorization.
create or replace function ascension_private.can_read_media(b text, object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select b in ('ascension-media','ascension-photos','ascension-seeker-resumes') and exists (
    select 1 from public.media_assets m
    where m.bucket = b and m.path = object_name and (
      m.owner_id = auth.uid()
      or (m.published and ascension_private.can_view_portfolio(m.owner_id))
    )
  )
$$;

drop policy if exists seeker_resume_published_read on storage.objects;
create policy seeker_resume_authorized_read on storage.objects for select to anon, authenticated using (
  bucket_id = 'ascension-seeker-resumes' and exists (
    select 1 from public.seeker_publications s
    where 'storage:' || objects.name = s.data->>'resume' and ascension_private.can_view_portfolio(s.id)
  )
);
