begin;

alter table private.newsletter_signup_requests
  drop constraint newsletter_signup_requests_source_check,
  drop constraint newsletter_signup_requests_consent_version_check,
  add constraint newsletter_signup_requests_source_consent_check check (
    (source = 'newsletter_page' and consent_version = 'newsletter_page_v1')
    or (source = 'contact_page' and consent_version = 'contact_page_newsletter_v1')
  );

create or replace function public.begin_newsletter_signup_request(
  p_email_hash text,
  p_source text,
  p_attempt_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claimed_email_hash text;
  v_consent_version text := case p_source
    when 'newsletter_page' then 'newsletter_page_v1'
    when 'contact_page' then 'contact_page_newsletter_v1'
  end;
  v_now timestamptz := clock_timestamp();
begin
  if p_email_hash is null
    or char_length(p_email_hash) <> 64
    or p_email_hash !~ '^[0-9a-f]{64}$'
  then
    raise exception using errcode = '22023', message = 'A valid email hash is required.';
  end if;
  if v_consent_version is null or p_attempt_id is null then
    raise exception using errcode = '22023', message = 'A valid newsletter request is required.';
  end if;

  insert into private.newsletter_signup_requests (
    email_hash,
    source,
    consent_version,
    provider_status,
    first_consented_at,
    last_consented_at,
    last_requested_at,
    request_count,
    last_attempt_id,
    updated_at,
    expires_at
  )
  values (
    p_email_hash,
    p_source,
    v_consent_version,
    'request_received',
    v_now,
    v_now,
    v_now,
    1,
    p_attempt_id,
    v_now,
    v_now + interval '12 months'
  )
  on conflict (email_hash) do update
  set source = excluded.source,
      consent_version = excluded.consent_version,
      provider_status = 'request_received',
      last_provider_code = null,
      last_consented_at = v_now,
      last_requested_at = v_now,
      request_count = private.newsletter_signup_requests.request_count + 1,
      last_attempt_id = p_attempt_id,
      updated_at = v_now,
      expires_at = v_now + interval '12 months'
  where private.newsletter_signup_requests.provider_status = 'provider_error'
     or (
       private.newsletter_signup_requests.provider_status = 'request_received'
       and private.newsletter_signup_requests.last_requested_at <= v_now - interval '2 minutes'
     )
     or (
       private.newsletter_signup_requests.provider_status in (
         'confirmation_requested',
         'already_registered'
       )
       and private.newsletter_signup_requests.last_requested_at <= v_now - interval '10 minutes'
     )
  returning email_hash into v_claimed_email_hash;

  return v_claimed_email_hash is not null;
end;
$$;

revoke all on function public.begin_newsletter_signup_request(text, text, uuid)
from public, anon, authenticated;

grant execute on function public.begin_newsletter_signup_request(text, text, uuid)
to service_role;

commit;
