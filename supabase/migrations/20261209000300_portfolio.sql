create function ascension_private.archive_ids() returns text[]
language sql immutable set search_path = '' as $$
  select array['education','projects','experience','technical-skills','achievements','leadership','vision']
$$;

create function ascension_private.portfolio_document(published_view boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  draft public.portfolios;
  section text;
  listing jsonb;
  meta jsonb;
  sections jsonb := '{}';
  result jsonb;
begin
  select * into strict draft from public.portfolios where slug = 'owner';
  foreach section in array ascension_private.archive_ids() loop
    meta := coalesce(draft.archives->section, jsonb_build_object('archiveTitle', section));
    execute format('select coalesce(jsonb_agg(jsonb_build_object(''key'',entry_key,''kind'',kind,
      ''visible'',visible,''content'',content) order by display_order,entry_key),''[]'')
      from public.%I where portfolio_id = $1 and (not $2 or visible)', case when section = 'technical-skills' then 'skills' else section end)
      into listing using draft.id, published_view;
    if published_view then
      select meta || jsonb_build_object(
        'entries', coalesce(jsonb_agg(item->'content') filter (where item->>'kind' = 'entry'), '[]'),
        'groups', coalesce(jsonb_agg(item->'content') filter (where item->>'kind' = 'group'), '[]'),
        'projects', coalesce(jsonb_agg(item->'content') filter (where item->>'kind' = 'project'), '[]')
      ) into meta from jsonb_array_elements(listing) entries(item);
    else
      meta := meta || jsonb_build_object('items', listing);
    end if;
    sections := sections || jsonb_build_object(section, meta);
  end loop;
  result := jsonb_build_object('profile', draft.profile);
  if draft.highlight is not null then result := result || jsonb_build_object('academicHighlight', draft.highlight); end if;
  if published_view then return result || jsonb_build_object('schemaVersion', 2, 'sections', sections); end if;
  return result || jsonb_build_object('revision', draft.revision, 'archives', sections);
end
$$;

create function ascension_private.validate_portfolio_urls(document jsonb) returns void
language plpgsql stable set search_path = '' as $$
declare
  pair record;
  child jsonb;
  uri text;
begin
  if jsonb_typeof(document) = 'object' then
    for pair in select * from jsonb_each(document) loop
      if pair.key in ('href','src','source','demo','github','linkedin') then
        uri := pair.value #>> '{}';
        if jsonb_typeof(pair.value) <> 'string'
          or not (uri = '' or ascension_private.safe_url(uri) or
            (pair.key in ('href','src') and exists (
              select 1 from public.media_assets m join storage.objects o on o.bucket_id = m.bucket and o.name = m.path
              where m.bucket = 'ascension-media' and 'storage:' || m.path = uri
            ))) then raise exception 'Invalid portfolio link'; end if;
      else
        perform ascension_private.validate_portfolio_urls(pair.value);
      end if;
    end loop;
  elsif jsonb_typeof(document) = 'array' then
    for child in select * from jsonb_array_elements(document) loop
      perform ascension_private.validate_portfolio_urls(child);
    end loop;
  end if;
end
$$;

create function ascension_private.store_creator_draft(p_document jsonb, p_expected integer) returns void
language plpgsql set search_path = '' as $$
declare
  draft public.portfolios;
  section text;
  relation text;
  archive jsonb;
  entry jsonb;
  entry_order integer;
  entry_content jsonb;
  entry_kind text;
  draft_profile jsonb := p_document->'profile';
  draft_highlight jsonb := nullif(p_document->'academicHighlight', 'null'::jsonb);
  archive_meta jsonb := '{}';
  keep_keys text[];
  project_ids text[];
begin
  select * into strict draft from public.portfolios where slug = 'owner' for update;
  if p_expected is distinct from draft.revision then raise exception 'The draft changed. Reload it before saving.' using errcode = '40001'; end if;
  if octet_length(p_document::text) > 320000 or jsonb_typeof(draft_profile) is distinct from 'object'
    or coalesce(draft_profile->>'displayName','') = '' or coalesce(draft_profile->>'title','') = ''
    or coalesce(draft_profile->>'email','') !~ '^[^[:space:]@<>]+@[^[:space:]@<>,]+\.[^[:space:]@<>,]+$'
    or jsonb_typeof(p_document->'archives') is distinct from 'object' then raise exception 'Invalid portfolio draft'; end if;
  if draft_highlight is not null and (coalesce(draft_highlight->>'verification','') not in ('reported','verified')
    or nullif(draft_highlight->>'value','') is null) then raise exception 'Invalid summary statistic'; end if;
  perform ascension_private.validate_portfolio_urls(p_document);
  foreach section in array ascension_private.archive_ids() loop
    relation := case when section = 'technical-skills' then 'skills' else section end;
    archive := p_document->'archives'->section;
    if nullif(archive->>'archiveTitle','') is null or jsonb_typeof(archive->'items') is distinct from 'array'
      or jsonb_array_length(archive->'items') > 200 then raise exception 'Invalid archive: %', section; end if;
    archive_meta := archive_meta || jsonb_build_object(section, archive - 'items');
    keep_keys := array[]::text[];
    project_ids := array[]::text[];
    entry_order := 0;
    for entry in select * from jsonb_array_elements(archive->'items') loop
      entry_content := entry->'content';
      entry_kind := entry->>'kind';
      if jsonb_typeof(entry_content) is distinct from 'object' or coalesce(entry_kind,'') not in ('entry','group','project')
        or length(coalesce(entry->>'key','')) not between 1 and 110
        or entry->>'key' = any(keep_keys) or jsonb_typeof(entry->'visible') is distinct from 'boolean' then
        raise exception 'Invalid archive entry';
      end if;
      if entry_kind = 'project' then
        if entry->>'key' in ('codefora','kampuskart','su-ai','suai') then
          entry_content := entry_content || jsonb_build_object('id', entry->>'key');
        end if;
        if section <> 'projects' or coalesce(entry_content->>'id','') !~ '^[a-z0-9][a-z0-9-]{0,79}$'
          or nullif(entry_content->>'name','') is null or nullif(entry_content->>'overview','') is null
          or entry_content->>'id' = any(project_ids)
          or jsonb_typeof(entry_content->'features') is distinct from 'array'
          or jsonb_typeof(entry_content->'technology') is distinct from 'array' then raise exception 'Invalid project'; end if;
        if entry_content->>'id' in ('codefora','kampuskart') then entry_content := entry_content || '{"role":"Founder"}'; end if;
        if entry_content->>'id' in ('su-ai','suai') or lower(regexp_replace(entry_content->>'name','[^a-zA-Z0-9]','','g')) = 'suai' then
          entry_content := entry_content - 'source';
        end if;
        project_ids := array_append(project_ids, entry_content->>'id');
      elsif nullif(entry_content->>'title','') is null then
        raise exception 'An archive entry needs a title';
      end if;
      keep_keys := array_append(keep_keys, entry->>'key');
      execute format('insert into public.%I(portfolio_id,entry_key,kind,content,display_order,visible)
        values($1,$2,$3,$4,$5,$6) on conflict (portfolio_id,entry_key) do update set
        kind = excluded.kind, content = excluded.content, display_order = excluded.display_order, visible = excluded.visible', relation)
        using draft.id, entry->>'key', entry_kind, entry_content, entry_order, (entry->>'visible')::boolean;
      entry_order := entry_order + 1;
    end loop;
    execute format('delete from public.%I where portfolio_id = $1 and not (entry_key = any($2))', relation) using draft.id, keep_keys;
  end loop;
  update public.portfolios set profile = draft_profile, highlight = draft_highlight,
    archives = archive_meta, revision = revision + 1 where id = draft.id;
end
$$;

create function public.creator_draft() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform ascension_private.require_admin();
  return ascension_private.portfolio_document(false);
end
$$;

create function public.save_creator_draft(p_document jsonb, p_expected integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform ascension_private.require_admin();
  perform ascension_private.store_creator_draft(p_document, p_expected);
  perform ascension_private.audit('portfolio.draft_saved');
  return ascension_private.portfolio_document(false);
end
$$;

create function public.publish_portfolio(p_expected integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  draft public.portfolios;
  publication jsonb;
begin
  perform ascension_private.require_admin();
  select * into strict draft from public.portfolios where slug = 'owner' for update;
  if p_expected is distinct from draft.revision or draft.revision = 0 then
    raise exception 'Save or reload the draft before publishing' using errcode = '40001';
  end if;
  publication := ascension_private.portfolio_document(true);
  perform ascension_private.validate_portfolio_urls(publication);
  insert into public.portfolio_publications(id, slug, content, draft_revision) values (draft.id, 'owner', publication, draft.revision)
    on conflict (id) do update set content = excluded.content, draft_revision = excluded.draft_revision;
  update public.media_assets as m set published = exists (
    select 1 from jsonb_path_query(publication, '$.** ? (@.type() == "string")') j(v) where (v #>> '{}') = 'storage:' || m.path
  ) where m.bucket = 'ascension-media';
  perform ascension_private.audit('portfolio.published', draft.id);
  return publication;
end
$$;

revoke all on function ascension_private.archive_ids(), ascension_private.portfolio_document(boolean),
  ascension_private.validate_portfolio_urls(jsonb), ascension_private.store_creator_draft(jsonb,integer) from public, anon, authenticated;
revoke all on function public.creator_draft(), public.save_creator_draft(jsonb,integer), public.publish_portfolio(integer) from public, anon, authenticated;
grant execute on function public.creator_draft(), public.save_creator_draft(jsonb,integer), public.publish_portfolio(integer) to authenticated;
