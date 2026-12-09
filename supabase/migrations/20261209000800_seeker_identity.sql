create function ascension_private.valid_seeker_username(candidate text) returns boolean
language sql immutable set search_path = '' as $$
  select candidate ~ '^[a-z0-9_]{3,30}$'
    and candidate not in ('admin','account','api','archive','archives','assets','auth','callback','creator','dashboard',
      'ganesh','ganeshvanamala','help','home','login','logout','me','online','portfolio','privacy','profile','public',
      'recovery','realm','register','resume','root','sanctum','seeker','settings','signin','signup','storage','support','www')
$$;

alter table public.profiles drop constraint profiles_username_check;
alter table public.profiles add constraint profiles_username_check
  check (ascension_private.valid_seeker_username(username));

create function public.seeker_username_available(p_username text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  perform ascension_private.require_account();
  return coalesce(ascension_private.valid_seeker_username(p_username), false)
    and not exists (select 1 from public.profiles where lower(username) = p_username);
end
$$;

create function public.claim_seeker_username(p_username text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := ascension_private.require_account();
begin
  if not coalesce(ascension_private.valid_seeker_username(p_username), false) then
    raise exception 'Choose a valid username' using errcode = '22023';
  end if;
  update public.profiles set username = p_username
    where id = caller and (username is null or username = p_username);
  if not found then raise exception 'Your username is already assigned' using errcode = '22023'; end if;
  return public.my_account();
exception when unique_violation then
  raise exception 'That username is already taken' using errcode = '23505';
end
$$;

revoke all on function public.seeker_username_available(text), public.claim_seeker_username(text) from public, anon;
grant execute on function public.seeker_username_available(text), public.claim_seeker_username(text) to authenticated;

create function public.preview_seeker_journey(p_username text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  caller uuid := ascension_private.require_account();
begin
  return (select jsonb_build_object('id', p.id, 'data', p.data, 'appearance', a.appearance, 'updated_at', p.updated_at)
    from public.profiles p left join public.avatars a on a.owner_id = p.id
    where p.username = p_username and (p.id = caller or exists (
      select 1 from public.user_roles r where r.user_id = caller and r.role = 'admin'
    )));
end
$$;

revoke all on function public.preview_seeker_journey(text) from public, anon;
grant execute on function public.preview_seeker_journey(text) to authenticated;

create or replace function public.save_seeker(p_username text, p_data jsonb, p_avatar jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := ascension_private.require_account();
  item record;
  field text;
  value jsonb;
begin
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
      if exists (select 1 from jsonb_each(value) d(k, v) where k not in ('education','projects','experience','achievements')
        or jsonb_typeof(v) <> 'array') then raise exception 'Invalid archive group'; end if;
      if exists (select 1 from jsonb_each(value) d(k, v) where jsonb_array_length(v) > 16) then raise exception 'Too many archive entries'; end if;
      if exists (select 1 from jsonb_each(value) d(k, v) cross join lateral jsonb_array_elements(v) e(entry)
        where jsonb_typeof(entry) <> 'object') then raise exception 'Invalid archive entry'; end if;
      if exists (select 1 from jsonb_each(value) d(k, v) cross join lateral jsonb_array_elements(v) e(entry)
        cross join lateral jsonb_each(entry) f(label, detail)
        where label not in ('context','dates','description','link') or jsonb_typeof(detail) <> 'string'
          or length(detail #>> '{}') > case label when 'description' then 1000 when 'link' then 2048 else 160 end
          or (label = 'link' and detail #>> '{}' <> '' and not ascension_private.safe_url(detail #>> '{}')))
        then raise exception 'Invalid archive entry detail'; end if;
    elsif field = 'resume' then
      if jsonb_typeof(value) <> 'string' or ((value #>> '{}') <> '' and not exists (
        select 1 from storage.objects o where o.bucket_id = 'ascension-seeker-resumes'
          and 'storage:' || o.name = (value #>> '{}') and split_part(o.name, '/', 1) = caller::text
      )) then raise exception 'Résumé PDF is unavailable'; end if;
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
  update public.profiles set username = p_username, data = p_data where id = caller and (username is null or username = p_username);
  if not found then raise exception 'Your username is already assigned' using errcode = '22023'; end if;
  update public.avatars set appearance = p_avatar where owner_id = caller;
  return public.my_account();
end
$$;
