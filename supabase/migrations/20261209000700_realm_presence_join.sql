create or replace function ascension_private.realm_realtime_permission(topic text, extension_name text, sending boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select ascension_private.is_realm_member(auth.uid()) and (
    -- Realtime checks Broadcast read access before joining any private channel.
    (topic = 'ascension:presence' and (extension_name = 'presence' or (extension_name = 'broadcast' and not sending)))
    or (topic ~ '^ascension:move:[0-9a-f-]{36}$' and extension_name = 'broadcast'
      and (not sending or topic = 'ascension:move:' || auth.uid()::text))
  )
$$;
