begin;
set local statement_timeout = '20s';
set local lock_timeout = '3s';

-- The exact personal origin may supply just one method. Historical rows with
-- unknown origin and all other sites retain the original two-field contract.
alter table private.contact_inquiries
  alter column email drop not null,
  alter column phone drop not null,
  add constraint contact_inquiries_methods_check check (
    (email is not null and phone is not null)
    or (source_origin is not distinct from 'https://arthurpisko.realtor'
        and (email is not null or phone is not null))
  );

alter table private.contact_rate_limit_events
  drop constraint contact_rate_limit_events_scope_check,
  add constraint contact_rate_limit_events_scope_check check (scope in ('client', 'email', 'phone'));

-- Keep the request and rate locks in one transaction for both RPCs. An
-- attributed row needs its origin at insert time, before the constraint runs.
create function private.accept_contact_inquiry(
  p_request_id uuid, p_name text, p_email text, p_phone text,
  p_interest text, p_message text, p_source_path text,
  p_contact_hash text, p_client_hash text, p_source_origin text
)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_existing private.contact_inquiries%rowtype;
  v_inquiry private.contact_inquiries%rowtype;
  v_now timestamptz := clock_timestamp();
  v_scope constant text := case when p_email is null then 'phone' else 'email' end;
  v_client_lock bigint;
  v_contact_lock bigint;
  v_client_fifteen_minutes bigint;
  v_client_day bigint;
  v_contact_fifteen_minutes bigint;
  v_contact_day bigint;
begin
  if p_request_id is null then
    raise exception using errcode = '22023', message = 'A request ID is required.';
  end if;
  if p_name is null or char_length(p_name) not between 1 and 120 then
    raise exception using errcode = '22023', message = 'A valid name is required.';
  end if;
  if p_email is null and p_phone is null then
    raise exception using errcode = '22023', message = 'An email or phone number is required.';
  end if;
  if p_source_origin is distinct from 'https://arthurpisko.realtor'
    and (p_email is null or p_phone is null) then
    raise exception using errcode = '22023', message = 'Both email and phone are required for this site.';
  end if;
  if p_email is not null and (char_length(p_email) not between 3 and 320 or btrim(p_email) = '') then
    raise exception using errcode = '22023', message = 'A valid email is required.';
  end if;
  if p_phone is not null and (char_length(p_phone) not between 1 and 60 or btrim(p_phone) = '') then
    raise exception using errcode = '22023', message = 'A valid phone number is required.';
  end if;
  if p_interest is null or char_length(p_interest) not between 1 and 100 then
    raise exception using errcode = '22023', message = 'A valid interest is required.';
  end if;
  if p_message is null or char_length(p_message) not between 1 and 5000 then
    raise exception using errcode = '22023', message = 'A valid message is required.';
  end if;
  if p_source_path is null
    or char_length(p_source_path) not between 1 and 500
    or p_source_path !~ '^/'
  then
    raise exception using errcode = '22023', message = 'A valid source path is required.';
  end if;
  if p_contact_hash is null
    or char_length(p_contact_hash) <> 64
    or p_contact_hash !~ '^[0-9a-f]{64}$'
    or p_client_hash is null
    or char_length(p_client_hash) <> 64
    or p_client_hash !~ '^[0-9a-f]{64}$'
  then
    raise exception using errcode = '22023', message = 'Valid rate-limit hashes are required.';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('contact-request:' || p_request_id::text, 0)
  );

  select *
  into v_existing
  from private.contact_inquiries
  where request_id = p_request_id;

  if found then
    return jsonb_build_object(
      'accepted', true,
      'created', false,
      'inquiryId', v_existing.id,
      'notificationStatus', v_existing.notification_status
    );
  end if;

  v_client_lock := hashtextextended('contact-client:' || p_client_hash, 0);
  v_contact_lock := hashtextextended('contact-' || v_scope || ':' || p_contact_hash, 0);

  perform pg_advisory_xact_lock(least(v_client_lock, v_contact_lock));
  if v_client_lock <> v_contact_lock then
    perform pg_advisory_xact_lock(greatest(v_client_lock, v_contact_lock));
  end if;

  select
    count(*) filter (where created_at > v_now - interval '15 minutes'),
    count(*)
  into v_client_fifteen_minutes, v_client_day
  from private.contact_rate_limit_events
  where scope = 'client'
    and identifier_hash = p_client_hash
    and created_at > v_now - interval '1 day';

  select
    count(*) filter (where created_at > v_now - interval '15 minutes'),
    count(*)
  into v_contact_fifteen_minutes, v_contact_day
  from private.contact_rate_limit_events
  where scope = v_scope
    and identifier_hash = p_contact_hash
    and created_at > v_now - interval '1 day';

  if v_client_fifteen_minutes >= 10
    or v_client_day >= 50
    or v_contact_fifteen_minutes >= 3
    or v_contact_day >= 10
  then
    return jsonb_build_object('accepted', false, 'reason', 'rate_limited');
  end if;

  insert into private.contact_inquiries (
    request_id,
    name,
    email,
    phone,
    interest,
    message,
    source_path,
    source_origin
  )
  values (
    p_request_id,
    p_name,
    p_email,
    p_phone,
    p_interest,
    p_message,
    p_source_path,
    p_source_origin
  )
  returning * into v_inquiry;

  insert into private.contact_rate_limit_events (
    request_id,
    scope,
    identifier_hash,
    created_at
  )
  values
    (p_request_id, 'client', p_client_hash, v_now),
    (p_request_id, v_scope, p_contact_hash, v_now);

  return jsonb_build_object(
    'accepted', true,
    'created', true,
    'inquiryId', v_inquiry.id,
    'notificationStatus', v_inquiry.notification_status
  );
end;
$$;

revoke all on function private.accept_contact_inquiry(uuid,text,text,text,text,text,text,text,text,text)
  from public, anon, authenticated, service_role;

-- Preserve both existing service-only interfaces and parameter names.
create or replace function public.begin_contact_inquiry(
  p_request_id uuid, p_name text, p_email text, p_phone text,
  p_interest text, p_message text, p_source_path text,
  p_email_hash text, p_client_hash text
)
returns jsonb language sql security definer set search_path = '' as $$
  select private.accept_contact_inquiry(p_request_id, p_name, p_email, p_phone,
    p_interest, p_message, p_source_path, p_email_hash, p_client_hash, null);
$$;

-- p_email_hash is the existing email HMAC or, only when email is absent,
-- the separate normalized phone HMAC computed by contact-submit.
create or replace function public.begin_contact_inquiry_from_site(
  p_request_id uuid, p_name text, p_email text, p_phone text,
  p_interest text, p_message text, p_source_path text,
  p_email_hash text, p_client_hash text, p_source_origin text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_source_origin is null or char_length(p_source_origin) > 255
    or p_source_origin !~ '^https?://[^/[:space:]]+$' then
    raise exception using errcode = '22023', message = 'A valid source origin is required.';
  end if;
  return private.accept_contact_inquiry(p_request_id, p_name, p_email, p_phone,
    p_interest, p_message, p_source_path, p_email_hash, p_client_hash, p_source_origin);
end;
$$;

commit;
