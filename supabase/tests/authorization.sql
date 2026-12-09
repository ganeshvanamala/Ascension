-- Run with psql as project owner against an isolated Supabase-compatible database.
-- The transaction rolls back all verification data.
\set ON_ERROR_STOP on
begin;

insert into auth.users(id,email,email_confirmed_at) values
 ('11111111-1111-4111-8111-111111111111','owner@example.invalid',null),
 ('22222222-2222-4222-8222-222222222222','a@example.invalid',now()),
 ('33333333-3333-4333-8333-333333333333','b@example.invalid',now());
set local role service_role;
select public.stage_owner_invite('11111111-1111-4111-8111-111111111111','owner@example.invalid');
reset role;
do $$
begin
  if exists(select 1 from public.user_roles where role = 'admin') then raise exception 'Unverified owner received admin'; end if;
end
$$;
update auth.users set email_confirmed_at = now() where id = '11111111-1111-4111-8111-111111111111';
do $$
begin
  if not exists(select 1 from public.user_roles where role = 'admin' and user_id = '11111111-1111-4111-8111-111111111111')
    then raise exception 'Verified owner did not receive Admin'; end if;
  if exists(select 1 from ascension_private.owner_invite) then raise exception 'Owner invitation was reusable'; end if;
end
$$;

set local role anon;
do $$
begin
  if exists (select 1 from public.portfolio_publications) then raise exception 'Draft seeded a public publication'; end if;
  begin
    perform public.creator_draft();
    raise exception 'Guest read creator draft';
  exception when insufficient_privilege then null;
  end;
end
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ begin
  if public.seeker_studio_access() then raise exception 'Solo mode exposed the Studio'; end if;
  begin
    perform public.save_seeker('test_seeker','{}','{}');
    raise exception 'Solo mode accepted a draft write';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.publish_seeker(true);
    raise exception 'Solo mode accepted publication';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects(bucket_id,name) values ('ascension-seeker-resumes',
      '22222222-2222-4222-8222-222222222222/99999999-9999-4999-8999-999999999999.pdf');
    raise exception 'Solo mode accepted a résumé upload';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
insert into ascension_private.realm_tester_grants(user_id,expires_at)
  values ('22222222-2222-4222-8222-222222222222',now()+interval '1 hour');

set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
select public.join_realm('44444444-4444-4444-8444-444444444444');
do $$
begin
  if not public.seeker_studio_access() then raise exception 'An admitted Seeker could not open Studio'; end if;
  if public.my_account()->>'role' <> 'seeker' then raise exception 'Signup default was not Seeker'; end if;
  begin
    update public.user_roles set role = 'admin';
    raise exception 'Seeker updated roles';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.creator_draft();
    raise exception 'Seeker read a draft';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.publish_portfolio(1);
    raise exception 'Seeker published the owner portfolio';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.stage_owner_invite('22222222-2222-4222-8222-222222222222','a@example.invalid');
    raise exception 'Seeker invoked owner staging';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_seeker('admin', '{"displayName":"Test A"}',
      '{"name":"","robe":"#443444","cloak":"#232838","accent":"gold","preset":"pilgrim"}');
    raise exception 'Reserved username was accepted';
  exception when invalid_parameter_value then null;
  end;
end
$$;
insert into storage.objects(bucket_id,name,metadata) values ('ascension-seeker-resumes',
  '22222222-2222-4222-8222-222222222222/88888888-8888-4888-8888-888888888888.pdf',
  '{"mimetype":"application/pdf","size":400}');
select public.save_seeker('test_seeker', '{"displayName":"Test A","bio":"Private draft","resume":"storage:22222222-2222-4222-8222-222222222222/88888888-8888-4888-8888-888888888888.pdf","education":["Test course"],"entryDetails":{"education":[{"dates":"2026"}]}}',
 '{"name":"","robe":"#443444","cloak":"#232838","accent":"gold","preset":"pilgrim"}');
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
do $$
begin
  if exists (select 1 from public.seeker_publications) then raise exception 'Private profile leaked'; end if;
  if public.preview_seeker_journey('test_seeker') is not null then raise exception 'Seeker read a private draft'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'ascension-seeker-resumes') then
    raise exception 'Seeker read an unpublished résumé belonging to another user';
  end if;
  begin
    perform public.claim_seeker_username('TEST_SEEKER');
    raise exception 'Uppercase username was accepted';
  exception when invalid_parameter_value then null;
  end;
end
$$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
select public.publish_seeker(true);
select public.save_seeker('test_seeker', '{"displayName":"Test A","bio":"Edited unpublished draft"}',
 '{"name":"","robe":"#443444","cloak":"#232838","accent":"gold","preset":"pilgrim"}');

select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
insert into storage.objects(bucket_id,name,metadata) values (
  'ascension-media',
  '11111111-1111-4111-8111-111111111111/88888888-8888-4888-8888-888888888888.pdf',
  '{"mimetype":"application/pdf","size":400}'
);
select public.register_media('ascension-media',
  '11111111-1111-4111-8111-111111111111/88888888-8888-4888-8888-888888888888.pdf','Local test PDF');
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
begin
  if exists (select 1 from storage.objects where bucket_id = 'ascension-media') then
    raise exception 'Unpublished owner media was readable';
  end if;
end
$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
declare draft jsonb := public.creator_draft();
begin
  if (public.preview_seeker_journey('test_seeker')->'data'->>'bio') is distinct from 'Edited unpublished draft' then
    raise exception 'Verified Admin could not preview a private draft';
  end if;
  if draft->>'revision' <> '1' then raise exception 'Seed draft was not loaded'; end if;
  draft := jsonb_set(draft, '{profile,tagline}', '"Publishing test"');
  draft := jsonb_set(draft, '{profile,resume}',
    '{"href":"storage:11111111-1111-4111-8111-111111111111/88888888-8888-4888-8888-888888888888.pdf","fileName":"Local.pdf"}');
  perform public.save_creator_draft(draft, 1);
  begin
    perform public.publish_portfolio(1);
    raise exception 'Stale draft was published';
  exception when serialization_failure then null;
  end;
  perform public.publish_portfolio(2);
  perform public.save_creator_draft(jsonb_set(public.creator_draft(), '{profile,tagline}', '"A private edit"'), 2);
end
$$;
select public.save_platform_settings(public.realm_settings() || '{"online_enabled":true,"max_seekers":2}');
reset role;

set local role service_role;
do $$
begin
  for request in 1..5 loop
    if not public.consume_resume_autofill_quota('22222222-2222-4222-8222-222222222222') then
      raise exception 'An eligible résumé request was denied';
    end if;
  end loop;
  begin
    perform public.consume_resume_autofill_quota('22222222-2222-4222-8222-222222222222');
    raise exception 'Résumé quota allowed an extra request' using errcode = '22023';
  exception when raise_exception then null;
  end;
end
$$;
reset role;

set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
begin
  if (select content->'profile'->>'tagline' from public.portfolio_publications) <> 'Publishing test' then
    raise exception 'Published portfolio changed with a private draft';
  end if;
  if (select data->>'bio' from public.seeker_publications) <> 'Private draft' then
    raise exception 'Seeker draft leaked into public profile';
  end if;
  if (select data #>> '{entryDetails,education,0,dates}' from public.seeker_publications) is distinct from '2026'
    or not exists (select 1 from storage.objects where bucket_id = 'ascension-seeker-resumes') then
    raise exception 'Structured archive or published résumé was unavailable';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'ascension-media'
    and name = '11111111-1111-4111-8111-111111111111/88888888-8888-4888-8888-888888888888.pdf') then
    raise exception 'Publishing did not expose the referenced PDF';
  end if;
end
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$
begin
  if public.seeker_username_available('dashboard') then raise exception 'Reserved name was available'; end if;
  if not public.seeker_username_available('available_example') then raise exception 'Unused name was unavailable'; end if;
  begin
    perform public.claim_seeker_username('different_example');
    raise exception 'Assigned username was changed';
  exception when invalid_parameter_value then null;
  end;
  if has_function_privilege('authenticated', 'public.consume_resume_autofill_quota(uuid)', 'execute') then
    raise exception 'Authenticated client could consume arbitrary résumé quotas';
  end if;
end
$$;
select public.join_realm('44444444-4444-4444-8444-444444444444');
do $$
begin
  if not ascension_private.realm_realtime_permission('ascension:move:22222222-2222-4222-8222-222222222222','broadcast',true)
    then raise exception 'Seat owner could not send movement'; end if;
  if ascension_private.realm_realtime_permission('ascension:move:33333333-3333-4333-8333-333333333333','broadcast',true)
    then raise exception 'Seeker impersonated another channel'; end if;
  if not ascension_private.realm_realtime_permission('ascension:presence','broadcast',false)
    or not ascension_private.realm_realtime_permission('ascension:presence','presence',true)
    then raise exception 'Realm member could not join the private presence channel'; end if;
  if ascension_private.realm_realtime_permission('ascension:presence','broadcast',true)
    then raise exception 'Realm member could broadcast to the presence channel'; end if;
  if ascension_private.can_upload('ascension-media','22222222-2222-4222-8222-222222222222/44444444-4444-4444-8444-444444444444.pdf')
    then raise exception 'Seeker could upload owner media'; end if;
  if ascension_private.can_upload('ascension-photos','33333333-3333-4333-8333-333333333333/44444444-4444-4444-8444-444444444444.png')
    then raise exception 'Seeker could upload into another account'; end if;
end
$$;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
do $$
begin
  begin
    perform public.claim_seeker_username('test_seeker');
    raise exception 'A second account claimed a username already in use';
  exception when unique_violation then null;
  end;
  if (public.claim_seeker_username(repeat('s', 30))->>'username') <> repeat('s', 30) then
    raise exception 'A valid 30-character username could not be claimed';
  end if;
end
$$;
select public.join_realm('55555555-5555-4555-8555-555555555555');
select public.report_seeker('22222222-2222-4222-8222-222222222222','Test moderation report');
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select public.moderate_seeker('22222222-2222-4222-8222-222222222222','suspend');
select public.save_platform_settings(public.realm_settings() || '{"registration_enabled":false}');
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$
begin
  if exists (select 1 from public.seeker_publications) then raise exception 'Suspended publication remained public'; end if;
  begin
    perform public.join_realm('44444444-4444-4444-8444-444444444444');
    raise exception 'Suspended user entered the Realm';
  exception when insufficient_privilege then null;
  end;
end
$$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
  if exists (select 1 from storage.objects where bucket_id = 'ascension-seeker-resumes') then
    raise exception 'Suspended résumé remained publicly visible';
  end if;
end $$;
reset role;
do $$
begin
  begin
    insert into auth.users(id,email) values ('77777777-7777-4777-8777-777777777777','disabled@example.invalid');
    raise exception 'Disabled registration created an account';
  exception when insufficient_privilege then null;
  end;
end
$$;
rollback;
