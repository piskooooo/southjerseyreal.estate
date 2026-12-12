-- Rollback-only. No notifications are sent. Use an isolated database.
begin;
set local statement_timeout = '10s';
do $$
declare
  site constant text := 'https://arthurpisko.realtor';
  regional constant text := 'https://southjerseyreal.estate';
  email constant text := 'visitor@example.invalid';
  phone constant text := '(856) 555-0100';
  request uuid := gen_random_uuid();
  inquiry uuid;
  result jsonb;
  work jsonb;
  invalid record;
  origin text;
  contact_hash text;
begin
  result := public.begin_contact_inquiry_from_site(request, 'Test', null, phone,
    'Buying', 'Phone only', '/', repeat('a',64), repeat('b',64), site);
  inquiry := (result->>'inquiryId')::uuid;
  assert inquiry is not null and (result->>'created')::boolean;
  work := public.claim_contact_notification(gen_random_uuid(), inquiry);
  assert work->>'phone' = phone and work->>'email' is null and work->>'sourceOrigin' = site;
  assert exists (select from private.contact_rate_limit_events
    where request_id=request and scope='phone' and identifier_hash=repeat('a',64));
  result := public.begin_contact_inquiry_from_site(request, 'Test', null, phone,
    'Buying', 'Phone only', '/', repeat('a',64), repeat('b',64), site);
  assert result->>'created' = 'false' and (result->>'inquiryId')::uuid = inquiry;
  assert (select count(*)=2 from private.contact_rate_limit_events where request_id=request);

  result := public.begin_contact_inquiry_from_site(gen_random_uuid(), 'Test', email, null,
    'Selling', 'Email only', '/', repeat('c',64), repeat('b',64), site);
  work := public.claim_contact_notification(gen_random_uuid(), (result->>'inquiryId')::uuid);
  assert work->>'email' = email and work->>'phone' is null and work->>'sourceOrigin' = site;

  foreach origin in array array[
    regional, 'https://www.southjerseyreal.estate', 'https://southjerseyreal-estate.pages.dev',
    'http://localhost:5173', 'http://127.0.0.1:5173'
  ] loop
    contact_hash := repeat(md5(origin), 2);
    result := public.begin_contact_inquiry_from_site(gen_random_uuid(), 'Test', null, phone,
      'Selling', 'Regional phone only', '/contact?topic=sell', contact_hash, contact_hash, origin);
    assert result->>'created' = 'true';
    work := public.claim_contact_notification(gen_random_uuid(), (result->>'inquiryId')::uuid);
    assert work->>'phone' = phone and work->>'email' is null and work->>'sourceOrigin' = origin;
    result := public.begin_contact_inquiry_from_site(gen_random_uuid(), 'Test', email, null,
      'Buying', 'Regional email only', '/contact?topic=buy', contact_hash, contact_hash, origin);
    assert result->>'created' = 'true';
    work := public.claim_contact_notification(gen_random_uuid(), (result->>'inquiryId')::uuid);
    assert work->>'email' = email and work->>'phone' is null and work->>'sourceOrigin' = origin;
  end loop;

  for invalid in select * from (values
    (site,null,null), (site,null,' '), (site,'   ',null),
    (regional,null,null), (regional,null,' '), (regional,'   ',null),
    (regional || '.example.org',null,phone), (regional || '.example.org',email,null),
    ('http://localhost:9999',null,phone), (null,email,null),
    (site || '.example.org',null,phone)
  ) as cases(origin,mail,tel) loop
    begin
      perform public.begin_contact_inquiry_from_site(gen_random_uuid(), 'Test', invalid.mail, invalid.tel,
        'Test', 'Invalid contact', '/', repeat('d',64), repeat('b',64), invalid.origin);
      raise exception 'Accepted incomplete or invalid contact for %', invalid.origin;
    exception when invalid_parameter_value then null;
    end;
  end loop;
  begin
    perform public.begin_contact_inquiry(gen_random_uuid(), 'Test', email, null,
      'Test', 'Legacy must require phone', '/', repeat('d',64), repeat('b',64));
    raise exception 'Legacy acceptance permitted a missing number';
  exception when invalid_parameter_value then null;
  end;
  begin
    update private.contact_inquiries set source_origin=null where id=inquiry;
    raise exception 'Missing origin bypassed contact requirements';
  exception when check_violation then null;
  end;

  for i in 2..4 loop
    result := public.begin_contact_inquiry_from_site(gen_random_uuid(), 'Test', null, phone,
      'Buying', 'Phone rate test', '/', repeat('a',64), repeat(i::text,64), site);
    assert (result->>'accepted')::boolean = (i<4), 'Phone limit across clients';
  end loop;
  assert result->>'reason' = 'rate_limited';
  result := public.begin_contact_inquiry_from_site(gen_random_uuid(), 'Test', email, phone,
    'Test', 'Regional still accepted with both', '/', repeat('a',64), repeat('e',64), regional);
  assert result->>'created' = 'true', 'Email and phone use different scopes';
  assert (select source_origin=regional from private.contact_inquiries where id=(result->>'inquiryId')::uuid);
end;
$$;
rollback;
