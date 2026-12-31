# Cloudflare Pages, Supabase, and Brevo

Contact reply guidance updated December 11, 2026. Insights prerendering reviewed October 18, 2026.

This is the production deployment guide for `southjerseyreal.estate`. It intentionally records resource names and public identifiers, but never secret values, contact submissions, or subscriber data.

The September 4 audit corrections were released September 5 in `3773f6a` and
`4150a58`. GitHub tests, Cloudflare Pages deployments, and independent checks of
the canonical production site passed. The downloaded `contact-submit` source
at that release matched `4150a58`, including the notification retry safeguard
and the existing production fallback origin/hostname policy. Configured
allowlists and secrets were preserved. The labeled preview delivery check and
test-record cleanup also passed; `docs/TODO.md` records the evidence.

## Architecture

```mermaid
flowchart LR
  Visitor[Website visitor] --> Pages[Cloudflare Pages]
  Admin[Authorized owner] --> Pages
  Admin --> Auth[Supabase Auth]
  Pages --> Turnstile[Cloudflare Turnstile]
  Pages --> Functions[Supabase Edge Functions]
  Admin --> Database
  Functions --> Turnstile
  Functions --> Database[(Private Supabase schema)]
  Functions --> DeployHook[Cloudflare Pages deploy hook]
  Functions --> Brevo[Brevo API]
  Functions --> GoogleReviews[Google Places API]
  Brevo --> Leads[leads@southjerseyreal.estate]
  Brevo --> DOI[Newsletter double opt-in]
```

- Frontend: Cloudflare Pages project `southjerseyreal-estate`, connected to `piskooooo/southjerseyreal.estate`, production branch `main`.
- Build: Node 22 on Pages build image v3, `npm run build`, output directory `dist`.
- Backend: Supabase project ref `sinbxruqlaywvbzcvfli` in `us-east-1`.
- Public functions: `contact-submit`, `newsletter-subscribe`, and `google-reviews`. JWT verification is disabled because visitors are anonymous. The form functions enforce an origin allowlist plus server-side Turnstile verification; `google-reviews` accepts only GET requests from its exact origin allowlist and returns public review data without exposing the Places API key.
- Authenticated function: `site-rebuild`. Gateway JWT verification is disabled so the function can return controlled responses, but it verifies the bearer user, exact allowed origin, private administrator slot, and protected hook URL before queueing a build.
- Email: Brevo sender `South Jersey Real Estate <arthur@southjerseyreal.estate>`.
- Newsletter: Brevo list ID `8`, double-opt-in template ID `2`.
- Abuse controls: Cloudflare Turnstile, honeypots, bounded request bodies, HMAC-only rate-limit identifiers, and provider cooldowns.
- Retention: private inquiry and newsletter-audit rows expire after 12 months; HMAC-only rate events expire after 48 hours.
- Private inquiry access: the authenticated, single-administrator `/admin` inbox backed by a UUID membership check. The browser never receives a service-role key, and the `private` schema remains outside the Data API.

## Current Production State

The Pages cutover completed on July 17, 2026.

September 5 release verification observed `contact-submit` v7,
`newsletter-subscribe` v8, `site-rebuild` v4, and `google-reviews` v2, all active
with gateway JWT verification disabled as intended. Downloaded sources match
the committed code, allowing formatting differences in the unchanged handlers.
Only `contact-submit` was targeted by the release command. Other function
version counters differed from the earlier inventory while retaining their
original July update timestamps; the cause of that metadata difference was not
established, so version numbers alone were not used as proof of deployment.

- `southjerseyreal.estate` and `www.southjerseyreal.estate` are active custom domains on the Pages project.
- Both proxied CNAME records point to `southjerseyreal-estate.pages.dev` and retain their original record IDs.
- Apex record ID: `a3ea2f26be68facb42220974e3168a40`.
- `www` record ID: `9fd184438d7ff9223f0922222167b081`.
- `BREVO_DOI_REDIRECT_URL` points to `https://southjerseyreal.estate/newsletter?confirmed=1`.
- The old Unraid application route and GHCR publishing workflow are retired. The shared `home-server` Tunnel remains because HomeBase CRM uses it; it is not part of this site's recovery path.
- Cloudflare Bot Fight Mode is off because its Free-plan behavior challenged every route and could not be scoped. Browser Integrity Check remains on. Form POSTs continue to be protected by server-verified Turnstile, exact origin allowlists, honeypots, and application rate limits.
- Google Search Console live URL inspection reported the apex URL available to Google and indexable on July 17, 2026.

Both public forms intentionally use the Turnstile action `turnstile-spin-v2`. This shared action is required by the saved Turnstile Spin workflow and its telemetry. It is not an endpoint ambiguity: each Edge Function independently checks the exact action, expected hostname, and browser origin before processing its own request shape.

Apply the inquiry newsletter consent migration before releasing the inquiry
opt-in in `contact-submit`. When selected, the contact form uses the existing
Brevo confirmation template, list, and redirect with the email from the
inquiry. The newsletter ledger records `contact_page` and
`contact_page_newsletter_v1` and shares the per-email cooldown with the
newsletter form.

## Public Build Variables

Configure the Supabase, Turnstile, and Node values in both the Pages production and preview environments. They are compiled into the browser bundle and are not secrets. Configure the production GA4 measurement ID only in the production environment; leave it unset in preview. As a defense in depth, the client refuses to load a non-test Analytics ID anywhere except the exact canonical hostname `southjerseyreal.estate`, so local QA, `www`, and `*.pages.dev` traffic cannot enter the production property.

```text
VITE_GA_MEASUREMENT_ID=G-97H86MNHP8
VITE_SUPABASE_URL=https://sinbxruqlaywvbzcvfli.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<browser-safe Supabase publishable key>
VITE_TURNSTILE_SITE_KEY=0x4AAAAAAD4GwgGgH6mUSw5r
NODE_VERSION=22
```

For CI browser tests only, the workflow builds with `VITE_GA_MEASUREMENT_ID=G-TEST123`. The client permits that inert test ID on `localhost` and `127.0.0.1`; do not use the production measurement ID for local or preview testing.

### Community-interest analytics

The owner selected this measurement addition on October 16, 2026. It uses the
existing consent-gated GA4 stream; no extra processor, browser storage, form
field, database change, or server-side tracking is introduced.

- `community_profile_open` records the first opening of an individual town
  during a county-page visit. `open_method` is `manual` or `anchor`; an anchor
  does not establish that a link was externally shared.
- `county_id` and `community_id` are public slugs resolved from the existing
  reviewed community-image ledger by stable section ID. Editable headings,
  arbitrary fragments, and unknown/new community IDs are not transmitted.
  For a newly added town, update the reviewed ledger before expecting tracking.
- Expand/collapse-all controls, individual collapse, repeated opens, React
  effect replays, content refreshes, and theme changes do not inflate opens.
  Returning to a county after another route begins a new page visit.
- The most recently opened town is attached as context to contact-page clicks,
  clicks on the approved agent/office phone or agent email, and successful
  contact `generate_lead`/`contact_lead` events. Reopening a previously counted
  town updates this context without adding an open event. Unrelated provider
  contacts, outbound links, and newsletter signups receive no town context.
- Context and deduplication live only in memory, expire after 30 minutes
  without a tracked action, and clear on consent withdrawal or page reload.
  Opens before consent are not replayed after opt-in. Private form submissions
  and their stored `source_path` are unchanged.

In GA4 **Main Website** (property `498019272`), open **Admin → Data display →
Custom definitions → Create custom dimensions**. Check for existing definitions
first, and register these **Event**-scoped parameters:

| Dimension name | Event parameter |
| --- | --- |
| County | `county_id` |
| Town | `community_id` |
| Profile open method | `open_method` |

On October 16, the authenticated GA4 Admin API independently listed all three
exact Event-scoped definitions on property `498019272`. Its read-only plan
skipped all three as already present; do not recreate them. The dedicated
Mac Mini CLI service account has Viewer access only on this property, and
connector writes remain disabled. Its local integration handoff is outside
this repository; no credentials belong in website source or build variables.

For traffic and search reporting, open Google's own dashboards in a signed-in
browser. Verify the `sc-domain:southjerseyreal.estate` property in Search
Console and **Main Website** (`498019272`) in GA4. Check dates and hostname
before comparing results. If a scheduled review cannot access either report,
return its direct link and date range for manual review. Keep missing figures
unavailable and continue the other checks. Do not use Windsor or a paid
reporting service.

Allow 24–48 hours after registration and new events before expecting populated
reports; definition verification alone does not establish report population.
See Google's
[custom-dimension instructions](https://support.google.com/analytics/answer/14239696).

Compare `community_profile_open` with contact-page clicks, approved phone/email
clicks, and `contact_lead`, broken down by County/Town. Count only `contact_lead`
for successful inquiries; adding `generate_lead` would double-count. Keep opens
as engagement events, not lead key events. This measures observed activity by
consenting visitors; it does not establish that a town caused an inquiry,
identify a seller or property, reconstruct earlier visits, or measure all
website traffic. Reloads and new tabs intentionally lose the in-memory context.

The [October 16 traffic and SEO review](analytics-town-attribution-review-2026-10-16.md)
records the historical baseline and next measurement plan. Historical page
traffic cannot be retrospectively assigned to individual expandable towns.

### Published content during builds

County prerendering includes each accepted town heading, summary, and dated
source note in readable initial HTML, with the same readable town anchor and
section key as the interactive page. It uses the normalized published page
document and preserves town removals and edits. Native disclosure controls
include the accepted detail paragraphs alongside the town's sources and
related reading. The interactive app adds images and bulk controls at startup.
Where a verified master plan is available, both renderers link to it using the
county path and existing town section ID. Interactive cards show the link in
the expanded details, or directly on a summary-only card.

The Guides & Local Stories routes use the directory and article components at build
time. It includes every accepted guide card and the complete article headings,
paragraphs, working checklists, sources, review dates, and related links. The
build uses the normalized published documents, preserving owner edits, ordering,
and intentional removals. Native links and section anchors remain readable
without JavaScript; the interactive app replaces this markup at startup using
the same components and stylesheet. The renderer is build-only and is not
imported into the browser bundle.

The owner-selected October 17 introduction rewrite uses a guarded, versioned
upgrade in the shared normalizer. For older county documents, a paragraph is
replaced only when its stable town ID and exact text match the frozen August
10 baseline in `legacyCommunitySummaries.json`. Only unchanged baseline source
notes are replaced; custom text, edited source notes, historical details,
town order, and removed cards are preserved. The internal
`communitySummariesVersion` marker prevents later owner edits or intentional
reverts from being replaced again after saving. The editor hides that marker.
The Markdown source and generated JSON remain the source of the reviewed
introductions; never regenerate the comparison baseline from new prose.
The separate `communityDetailsVersion` upgrade compares exact historical
fields by town ID against `legacyCommunityDetails.json`. It replaces unchanged
details and appends verified sources for the new figures. The [community
review](community-profile-drafts.md#december-11-2026-expanded-detail-review)
explains the sources, omissions and regeneration process.
See `docs/TODO.md` for the rewrite's review and publication status.

Cloudflare Pages production builds are identified by `CF_PAGES=1` together with
`CF_PAGES_BRANCH=main`. They require the Supabase URL and publishable key, and
stop on a published-content request timeout, HTTP error, malformed response, or
rejected content document. A content-service failure must not produce a
successful production build containing older compiled metadata.
A valid empty published-row result remains supported for the compiled-content
bootstrap state and emits an explicit production warning.

For an intentional local, test, or preview build using only compiled content:

```bash
SJRE_PRERENDER_OFFLINE=1 npm run build
```

`SJRE_PRERENDER_OFFLINE=1` skips the published-content request. It is forbidden
for Pages production: the build rejects that setting when `CF_PAGES=1` and
`CF_PAGES_BRANCH=main`. Keep it unset in the Pages production environment.
Local and preview builds may otherwise fall back to compiled content if their
published-content configuration or service is unavailable; configured request
failures produce a warning. `npm run test:compliance` selects offline mode
explicitly so its fixture Supabase URL does not need a live content service.

The browser has a separate ten-second public-content deadline and can recover
to compiled page content after a failed request. That runtime fallback does not
relax the production build requirement.

## Backend Secrets

The Supabase Edge Function secret store must contain the following names. Set values through the dashboard or Supabase CLI without printing them to a terminal transcript or committing them.

```text
BREVO_API_KEY
BREVO_DOI_REDIRECT_URL
BREVO_DOI_TEMPLATE_ID
BREVO_NEWSLETTER_LIST_ID
CONTACT_ALLOWED_ORIGINS
CONTACT_AUDIT_HMAC_KEY
CONTACT_NOTIFICATION_CRON_SECRET
CONTACT_NOTIFICATION_FROM_EMAIL
CONTACT_NOTIFICATION_FROM_NAME
CONTACT_NOTIFICATION_TO_EMAIL
CONTACT_TURNSTILE_EXPECTED_ACTION
NEWSLETTER_ALLOWED_ORIGINS
NEWSLETTER_AUDIT_HMAC_KEY
NEWSLETTER_TURNSTILE_EXPECTED_ACTION
TURNSTILE_EXPECTED_HOSTNAMES
TURNSTILE_SECRET
CLOUDFLARE_PAGES_DEPLOY_HOOK_URL
GOOGLE_PLACES_API_KEY
GOOGLE_PLACE_ID
REVIEWS_ALLOWED_ORIGINS
```

Supabase Vault also stores the protected scheduled-worker URL and cron secret under these names:

```text
sjre_contact_notification_function_url
sjre_contact_notification_cron_secret
```

## Deploy Supabase Changes

Authenticate with the personal Supabase account, then run from the repository root:

```bash
npx supabase link --project-ref sinbxruqlaywvbzcvfli
npx supabase db push
npx supabase functions deploy contact-submit --no-verify-jwt
npx supabase functions deploy newsletter-subscribe --no-verify-jwt
npx supabase functions deploy google-reviews --no-verify-jwt
npx supabase functions deploy site-rebuild --no-verify-jwt
npx supabase db lint --linked --level warning
```

Deploy database migrations before functions when a function depends on a new RPC or table. Confirm all four functions remain active and show `verify_jwt: false` after deployment; each function performs its own request validation.

### Configure About-page Google reviews

The About page is the only public page that can request review content, and it
does so only after a visitor selects **Load Google reviews**. The homepage, county
guides, resource pages, and navigation do not call the Places API.

1. Create or select a Google Cloud project with billing attached, then enable **Places API (New)**.
2. Create an API key restricted to **Places API (New)**. Store it only as the Supabase secret `GOOGLE_PLACES_API_KEY`; do not add it to a Vite variable or repository file.
3. Resolve the verified Google Business listing to its stable Place ID and store only that identifier as `GOOGLE_PLACE_ID`.
4. Set `REVIEWS_ALLOWED_ORIGINS` to the exact production, `www`, Pages, and approved local origins.
5. Set the Google Cloud quota for **Places API Place Details Enterprise + Atmosphere** below the 1,000-request monthly free cap. A limit of 30 requests per day keeps a full month below 1,000 while allowing normal About-page traffic.
6. Deploy `google-reviews` with `--no-verify-jwt`, then open `/about`. Confirm no
   request occurs before activation, select **Load Google reviews**, and verify
   that the review cards expand in place with author attribution, reviewer images,
   dates, the rating-selection notice, and source links without CSP or CORS errors.

Google currently categorizes the `reviews` field under Place Details Enterprise +
Atmosphere, with 1,000 free billable events per month. The function and browser use
`Cache-Control: no-store` because Places content cannot be stored or cached under
the standard API policy. When Google returns an error or the quota is exhausted,
the About page falls back to direct Google, Facebook, Zillow, and Realtor.com links.

### Provision the private website editor

1. In Supabase Auth, keep global public signup disabled and add `/admin` callback URLs for the production, Pages preview, and local origins. Keep the email provider enabled so the invited owner can use password and recovery login: `[auth] enable_signup = false` blocks new accounts while `[auth.email] enable_signup = true` keeps email authentication available to the existing account.
2. Create the sole administrator Auth account through the dashboard. Do not add its email address to source code or browser authorization logic.
3. Copy that account's Auth user UUID and bind the private single-user slot in the SQL Editor:

```sql
insert into private.site_admins (slot, user_id)
values (1, '<AUTH_USER_UUID>'::uuid)
on conflict (slot) do update
set user_id = excluded.user_id,
    updated_at = clock_timestamp();
```

4. In Cloudflare Pages, create a Deploy Hook named `website-editor` for `main`. Store its URL only as the Supabase Edge Function secret `CLOUDFLARE_PAGES_DEPLOY_HOOK_URL`.
5. Add `VITE_SUPABASE_PUBLISHABLE_KEY` to both Pages production and preview build variables. It is browser-safe; never substitute the service-role key.
6. Deploy `site-rebuild`, then test password sign-in, magic-link sign-in, draft save, publish, discard, image replacement, the private inquiry inbox, and sign-out.
7. After publishing an SEO-title test, confirm the hook starts a Pages build and the rebuilt route HTML contains the new `<title>`, description, canonical URL, social metadata, and `<!-- seo-prerendered -->` marker.

## Deploy the Frontend

1. Run `npm ci` and `npm run build` locally.
2. Confirm `dist/_redirects` and `dist/_headers` exist after the build.
3. Commit and push `main` to `origin`.
4. In Cloudflare Pages, confirm the production deployment used Node 22 and finished successfully.
5. Open the deployment URL and check the homepage, one county page, `/contact`, `/newsletter`, `/privacy-policy`, and a nonexistent route.

Cloudflare Pages automatically deploys each push to `main`. Pull requests and non-production branches receive preview deployments.

The GitHub App installation named `Cloudflare Workers and Pages` must include the
`piskooooo/southjerseyreal.estate` repository. If the Pages dashboard reports that
the project is disconnected, open the repository's Pages settings, select
**Manage** beside the Git repository, add this repository to the GitHub App's
repository access, save, and then confirm the warning disappears before pushing.

## Test the Forms

Use clearly labeled test information that can be removed afterward.

1. Submit one Contact request through the deployed website.
2. Confirm the page reports success.
3. Confirm the private Supabase row reaches notification status `sent` without printing its personal fields.
4. Confirm the routed `leads@` mailbox receives the Brevo notification.
5. Submit one Newsletter request with the consent checkbox selected.
6. Confirm the double-opt-in email arrives, follow its confirmation link, and confirm the address enters Brevo list `8` only after confirmation.
7. Confirm the browser console has no CSP, CORS, Turnstile, or mixed-content errors on desktop and mobile widths.
8. Delete the test inquiry, its rate-limit rows, the HMAC-only newsletter audit row, and the Brevo test contact.

Do not use a Turnstile test key in production. The repository's validation script may use a dummy token only to prove the configured secret reaches Siteverify; a rejected dummy response is expected.

Run the automated checks before every Edge Function or forms deployment:

```bash
npm test
npm run test:edge
npm run build
npm run test:compliance
```

`npm run test:edge` requires Deno on `PATH` and type-checks all four deployed
entrypoints with `--node-modules-dir=none --frozen`, using the committed
`deno.lock` dependency graph. The GitHub workflow installs Deno
2.9.4 and runs these checks alongside the unit and rendered compliance suites
for `main` pushes, pull requests targeting `main`, and manual dispatches. The
transactional database suite remains a separate local-stack check.

Run the transactional database checks when Docker and the local Supabase stack are available:

```bash
npx supabase start
npm run test:db
```

The database test runs inside a transaction and covers private-schema privileges, contact idempotency and rate limits, notification state transitions, newsletter cooldowns, retention, and cron configuration.

If `npm run test:db` cannot start because Docker Desktop cannot mount this
repository, grant Docker Desktop filesystem access to the repository's parent
folder and retry. The failure occurs before the SQL checks run; do not treat it
as a database-test failure.

## View Private Contact Inquiries

### Regional and personal site reply options

Apply `20261212011000_regional_contact_methods.sql` after
`20261211220000_personal_contact_methods.sql`, deploy `contact-submit` with
`--no-verify-jwt`, verify delivery, then release the regional frontend.
Both migrations preserve the service-only RPC signatures. The Edge Function
checks the request origin against the configured allowlist and the verified
Turnstile hostname. Keep those settings intact.

Visitors can give an email address, a phone number, or both on the regional
site and `https://arthurpisko.realtor`. The regional origins are the HTTPS
apex, `www`, and `southjerseyreal-estate.pages.dev`, plus the existing HTTP
development origins `localhost:5173` and `127.0.0.1:5173` when allowed.
Legacy calls and other origins still require both fields. Each supplied
method must pass validation on the two sites. Regional newsletter signup
requires a valid email, an explicit check of the optional box and email
confirmation. The personal site cannot request newsletter signup.

Regional links may preselect a topic with `/contact?topic=buy`, `sell`,
`both`, `question`, `providers` or `advertising`. Visitors can always change
the selection. Unknown values leave the topic empty.

An unused contact field is stored as NULL. Email retains its rate limit when
present. Otherwise the existing `p_email_hash` argument carries a separate
phone HMAC based on digits without a leading US country code for 11-digit
numbers starting with 1. Client limits and retention are unchanged.
Phone-only notifications omit Reply-To.

Run the rollback-only `supabase/tests/contact-method-regression.sql` in an
isolated test database alongside the source and outcome checks. For a real
preview, verify each single-method path with a labeled test, leaving signup
unchecked. Confirm inbox receipt, notification routing, no signup and scoped
cleanup. Do not expand the production allowlist for testing. If reverting,
restore the affected frontend first and keep the compatible receiver for
outstanding notifications and single-method records. Never restore NOT NULL
constraints over those records.

### Source attribution and delivery evidence

The contact handler records the allowed request origin only after its hostname
matches the verified Turnstile hostname. The private `source_origin` field
distinguishes the personal `arthurpisko.realtor` site from the regional guide.
Historical entries remain unattributed; do not infer their site from `/`.
The admin inbox links only the two canonical production origins and labels
unknown origins explicitly. Notification emails include the recorded website.

Database `notification_status = 'sent'` means Brevo accepted the notification,
not that it reached a mailbox. The inbox labels this **Accepted by email
provider**. Verify provider delivery events and recipient receipt separately;
never requeue an accepted message merely because a mailbox search is empty.

Deploy `20261030191000_record_contact_source.sql` before deploying the updated
`contact-submit` handler and admin frontend. The old acceptance RPC remains
available for backward compatibility. Run the rollback-only SQL checks in
`supabase/tests/contact-source-regression.sql` with an authorised SQL connection;
they are separate from the pgTAP suite and send no email.

Use `/admin`, open **Contact**, and select **Manage inquiries**. Access is granted only when the signed-in Auth user UUID owns the private administrator slot. For recovery or database auditing, the Supabase Dashboard SQL Editor remains available while signed in to the project-owner account with MFA.

Do not create shared accounts, expose the `private` schema through the Data API, export inquiries to an unmanaged file, or add a service-role key to the browser.

```sql
select
  request_id,
  created_at,
  name,
  email,
  phone,
  interest,
  message,
  source_path,
  notification_status,
  notification_attempt_count,
  last_notification_attempt_at,
  sent_at,
  expires_at
from private.contact_inquiries
order by created_at desc
limit 100;
```

For a production test, inspect only the delivery metadata needed for verification. Copy the exact `request_id` UUID from the clearly labeled test row, then remove only that request and its rate events in one transaction:

```sql
begin;

delete from private.contact_rate_limit_events
where request_id = '<replace-with-exact-request-id>'::uuid;

delete from private.contact_inquiries
where request_id = '<replace-with-exact-request-id>'::uuid;

commit;

select count(*) as inquiry_rows_remaining
from private.contact_inquiries
where request_id = '<replace-with-exact-request-id>'::uuid;

select count(*) as rate_event_rows_remaining
from private.contact_rate_limit_events
where request_id = '<replace-with-exact-request-id>'::uuid;
```

Both counts must return zero. Never paste real inquiry data into logs, tickets, commits, or chat transcripts.

### Notifications requiring manual review

The contact handler checks retry eligibility before calling Brevo. A later
attempt at least ten minutes after the first attempt, or one with an invalid
first-attempt timestamp, is deferred to `manual_review` with
`retry_window_expired`. A claimed attempt beyond the six-attempt limit is
deferred with `attempts_exhausted`. Provider errors can also require manual
review. These checks cover reclaimed sending leases as well as scheduled
retries, because an interrupted request may already have been accepted by Brevo.

`manual_review` stops automatic retries; it does not delete the inquiry or
establish that delivery failed. The inquiry remains available in the private
administrator inbox until its normal retention deadline. An authorized owner
can inspect delivery metadata in the Supabase Dashboard without exporting the
message:

```sql
select
  request_id,
  notification_status,
  notification_attempt_count,
  first_notification_attempt_at,
  last_notification_attempt_at,
  provider_code,
  provider_message_id,
  sent_at
from private.contact_inquiries
where notification_status = 'manual_review'
order by created_at;
```

Check the matching Brevo transaction and intended mailbox privately before
deciding whether a manual follow-up is needed. If delivery was accepted, avoid
resending the same notification. If delivery is absent or uncertain, handle
the inquiry through an owner-reviewed follow-up and retain the decision in a
private operational record. Do not reset attempt timestamps or notification
keys, or blindly requeue an aged notification to bypass the duplicate-delivery
safeguard. No automatic manual-review alert or inbox resend control is added
by this maintenance change.

## Production Domain Verification

The Pages cutover is complete. After deployment changes, confirm that the apex, `www`, and `pages.dev` hostnames serve the expected revision, that the apex and `www` Pages custom domains remain active with valid SSL, and that both public forms still use the production Brevo redirect and Supabase endpoints.

## Recovery

If a frontend release fails, redeploy the last known-good Cloudflare Pages deployment or revert the faulty Git revision and push `main`. Leave Supabase, Brevo, Turnstile, and the Pages custom-domain DNS records in place unless the incident is isolated to one of those services. If a database or Edge Function release fails, restore the last known-good function and apply a forward migration; never rewrite production migration history.

The retired Unraid containers, GHCR packages, and any South Jersey Real Estate ingress entries are not required for recovery. If they still exist outside this repository, remove only project-scoped resources during routine infrastructure maintenance. Never delete or alter the shared `home-server` Tunnel or HomeBase CRM routes while maintaining this site.

### Enquiry outcomes (2026-10-30)

The existing private contact inbox lets the administrator record **Not yet reviewed**, **Not a suitable enquiry**, **Qualified enquiry**, **Consultation booked**, or **Test — exclude from results**. Saving an outcome does not send email or change notification state. New and historical enquiries begin unreviewed; do not infer qualification from a form submission alone. The server enforces the existing administrator membership and refuses expired/missing records.

For a retained, dated cohort and verified source origin, exclude tests from received enquiries; count qualified plus consultation-booked as qualified enquiries, and consultation-booked separately as booked consultations. Report unreviewed records and unknown historical sources separately. These are retained-cohort counts, not lifetime totals or conversion rates: the inbox's existing retention still applies and no traffic denominator is established. Campaign parameters remain in the source path. Do not export names, email addresses, messages, or other customer details to analytics. Compare equivalent seasonal periods only when evidence is available.

Deployment: apply `20261030195000_record_contact_outcome.sql` before publishing the outcome UI. `supabase/tests/contact-outcome-regression.sql` is rollback-only and sends nothing; it checks administrator enforcement, valid/invalid saves, missing records, inbox reads, and unchanged notification state.

Controlled live verification on October 30, 2026: `AP-SITE-TEST-20261030-02` created one inquiry with one notification attempt, verified origin `https://arthurpisko.realtor`, and QA campaign parameters. The received mailbox message contained that origin and campaign; one matching message was present. Brevo recorded one Sent and one Delivered event (two lifecycle events, not two emails). Delivery took approximately three minutes. The pre-fix test `AP-SITE-TEST-20261030-01` also arrived once, after approximately nineteen minutes, retaining its historical missing attribution. Neither was resent. Authentication passed in the received headers; DNS and recipient settings were not changed. This verifies these controlled submissions, not a delivery-time guarantee.

Release status: attribution commit `176ca80c71c528af7264f73ea19e2a277222077e` and outcome commit `07fbe91750699f5a90589d52745a348e5b12ff6c` are pushed and deployed. Both migrations and the attribution-aware `contact-submit` function are live. The outcome release passed independent review, 380 unit tests, 183 rendered checks, rollback-only database checks, and [CI run 41114360099](https://github.com/piskooooo/southjerseyreal.estate/actions/runs/41114360099). Live browser inspection confirmed both controlled records are marked **Test — exclude from results**, and the post-fix record links to the correct personal site and campaign. These retained verification records have one notification attempt each; no real enquiry was classified. The personal site's seller content and Google Business Profile edit are documented only in that project's release record, not as regional-site work.
