create table ascension_private.resume_autofill_limits (
  subject uuid primary key,
  window_start timestamptz not null,
  requests integer not null
);

create function public.consume_resume_autofill_quota(p_user uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  current_window timestamptz := date_trunc('hour', now());
  global_bucket constant uuid := '00000000-0000-0000-0000-000000000000';
  subject_id uuid;
begin
  if not exists (select 1 from auth.users u join public.profiles p on p.id = u.id
    where u.id = p_user and u.email_confirmed_at is not null and p.status = 'active') then return false; end if;
  foreach subject_id in array array[p_user, global_bucket] loop
    insert into ascension_private.resume_autofill_limits as limits(subject, window_start, requests)
    values (subject_id, current_window, 1)
    on conflict (subject) do update set window_start = current_window,
      requests = case when limits.window_start = current_window then limits.requests + 1 else 1 end
      where limits.window_start <> current_window
        or limits.requests < case when subject_id = global_bucket then 100 else 5 end;
    if not found then raise exception 'Résumé processing limit reached' using errcode = 'P0001'; end if;
  end loop;
  return true;
end
$$;

revoke all on function public.consume_resume_autofill_quota(uuid) from public, anon, authenticated;
grant execute on function public.consume_resume_autofill_quota(uuid) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('ascension-seeker-resumes', 'ascension-seeker-resumes', false, 10485760, array['application/pdf']);

create policy seeker_resume_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'ascension-seeker-resumes' and name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.pdf$'
  and split_part(name, '/', 1) = auth.uid()::text
  and (select public.my_account()->>'verified') = 'true'
  and (select public.my_account()->>'status') = 'active'
);

create policy seeker_resume_private_read on storage.objects for select to authenticated using (
  bucket_id = 'ascension-seeker-resumes' and split_part(name, '/', 1) = auth.uid()::text
);

create policy seeker_resume_published_read on storage.objects for select to anon, authenticated using (
  bucket_id = 'ascension-seeker-resumes' and exists (
    select 1 from public.seeker_publications s where 'storage:' || objects.name = s.data->>'resume'
  )
);

create policy seeker_resume_delete on storage.objects for delete to authenticated using (
  bucket_id = 'ascension-seeker-resumes' and split_part(name, '/', 1) = auth.uid()::text
  and not exists (select 1 from public.seeker_publications s where 'storage:' || objects.name = s.data->>'resume')
);
