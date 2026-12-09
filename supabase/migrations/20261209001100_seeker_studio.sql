create function public.seeker_studio_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select ascension_private.is_realm_member(auth.uid())
$$;

revoke all on function public.seeker_studio_access() from public, anon;
grant execute on function public.seeker_studio_access() to authenticated;

create policy seeker_studio_media_upload on storage.objects as restrictive for insert to authenticated
with check (bucket_id not in ('ascension-photos','ascension-seeker-resumes') or (select public.seeker_studio_access()));

create or replace function public.save_seeker(p_username text, p_data jsonb, p_avatar jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := ascension_private.require_account();
  item record;
  field text;
  value jsonb;
begin
  if not ascension_private.is_realm_member(caller) then raise exception 'An active Online Realm session is required' using errcode = '42501'; end if;
  if p_username is null or not ascension_private.valid_seeker_username(p_username) or jsonb_typeof(p_data) is distinct from 'object'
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
    elsif field = 'entryDetails' then
      if jsonb_typeof(value) <> 'object' then raise exception 'Invalid archive details'; end if;
      if exists (select 1 from jsonb_each(value) d(k, v) where k not in ('education','projects','experience','achievements','leadership')
        or jsonb_typeof(v) <> 'array') then raise exception 'Invalid archive group'; end if;
      if exists (select 1 from jsonb_each(value) d(k, v) where jsonb_array_length(v) > 16) then raise exception 'Too many archive entries'; end if;
      if exists (select 1 from jsonb_each(value) d(k, v) cross join lateral jsonb_array_elements(v) e(entry)
        where jsonb_typeof(entry) <> 'object') then raise exception 'Invalid archive entry'; end if;
      if exists (select 1 from jsonb_each(value) d(k, v) cross join lateral jsonb_array_elements(v) e(entry)
        cross join lateral jsonb_each(entry) f(label, detail)
        where label not in ('context','dates','description','link','source','role','degree','specialization','grade','startDate','endDate','technologies','features','contributions','responsibilities','impact') or jsonb_typeof(detail) <> 'string'
          or length(detail #>> '{}') > case when label in ('description','technologies','features','contributions','responsibilities','impact') then 1000 when label in ('link','source') then 2048 else 160 end
          or (label in ('link','source') and detail #>> '{}' <> '' and not ascension_private.safe_url(detail #>> '{}')))
        then raise exception 'Invalid archive entry detail'; end if;
    elsif field = 'resume' then
      if jsonb_typeof(value) <> 'string' or ((value #>> '{}') <> '' and not exists (
        select 1 from storage.objects o where o.bucket_id = 'ascension-seeker-resumes'
          and 'storage:' || o.name = (value #>> '{}') and split_part(o.name, '/', 1) = caller::text
      )) then raise exception 'Résumé PDF is unavailable'; end if;
    elsif field in ('displayName','headline','bio','organization','currentRole','location','aspirations','github','linkedin','photo') then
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
  update public.profiles set username = p_username, data = p_data where id = caller and (username is null or username = p_username);
  if not found then raise exception 'Your username is already assigned' using errcode = '22023'; end if;
  update public.avatars set appearance = p_avatar where owner_id = caller;
  return public.my_account();
end
$$;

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
