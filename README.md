# South Jersey Real Estate

React/Vite source for `southjerseyreal.estate`.

## Project Status

**Complete as of August 7, 2026.** The selected website roadmap, production
deployment, compliance implementation, owner reviews, and Google Business
Profile ownership handoff are finished. The roadmap is closed; a small current
follow-up remains in `docs/TODO.md` for indexing checks on six stories and
reviewing the Eastampton master plan. Routine operations, quarterly reviews,
content maintenance, and explicitly deferred concepts are not unfinished website work.

The repository's latest QA recheck on August 10, 2026 passed 100 unit tests, 66
rendered browser checks, 43 transactional database checks, Edge Function type
checks, the production build, and a zero-vulnerability npm audit.

The authoritative completion record is [`docs/TODO.md`](docs/TODO.md). Reusable project descriptions, the complete status-labeled feature inventory, and marketing claim guidance are in [`docs/marketing-project-description.md`](docs/marketing-project-description.md). The compliance implementation and ongoing review boundaries are recorded in [`docs/compliance-review-checklist.md`](docs/compliance-review-checklist.md), with a concise handoff in [`docs/compliance-review-packet.md`](docs/compliance-review-packet.md). The current visual system is documented in [`docs/color-palette.md`](docs/color-palette.md), the dark-theme decision record is in [`docs/dark-theme-palette-review.md`](docs/dark-theme-palette-review.md), and exact restore points are recorded in [`docs/theme-archive-notes.md`](docs/theme-archive-notes.md). Cloud deployment and recovery procedures are in [`docs/cloudflare-pages-supabase-brevo.md`](docs/cloudflare-pages-supabase-brevo.md).

## Project Layout

- `src/content/generatedSiteData.ts` contains the compliance-reduced county/community fallback structure.
- `src/content/communityImageSources.json` records the source, creator, license, and local path for all 166 community-card images in `public/assets/community`.
- `src/content/complianceData.json` is the single source for verified brokerage, office, and salesperson facts.
- `src/content/siteEditor.ts` maps those fallbacks into the draft/published website-content model.
- `docs/community-profile-drafts.md` records the published, sourced county/community copy and editorial review history.
- `src/admin` contains the private, single-administrator website editor and contact inbox served at `/admin`.
- `src/content/navigation.ts` controls header dropdowns, footer links, and social links.
- `src/components/Layouts.tsx` contains reusable page renderers and the public forms.
- `src/cloudForms.ts` calls the public form endpoints without exposing backend credentials.
- `src/reviews.ts` loads the public Google review feed used only on the About page.
- `supabase/functions` contains the protected public form/review handlers and authenticated Pages-rebuild handler.
- `supabase/migrations` contains form storage, rate limiting, retention, notification scheduling, and the private editor schema.

## Local Commands

```bash
npm install
npm run dev
npm run build
npm run import:live
npm test
npm run test:compliance
npm run test:db
```

`npm test` runs the frontend and Edge Function unit/component suite. `npm run test:compliance`
builds the production site and runs the full hydrated-route, metadata, keyboard, screenshot,
and automated accessibility suite in Chrome using its own strict preview server on port 4174.
`npm run test:db`
runs the transactional Supabase regression suite against the local Supabase stack and
therefore requires Docker and `supabase start`.

Create an ignored `.env.local` from `.env.example` for local Vite builds. The browser-visible settings are the GA4 measurement ID, Supabase project URL, Supabase publishable key, and Turnstile site key; none is a service-role credential.

## Production Hosting

- Cloudflare Pages project: `southjerseyreal-estate`
- Production branch: `main`
- Build command: `npm run build`
- Output directory: `dist`
- Default build image: v3 with Node 22
- Public site hostnames: `southjerseyreal.estate`, `www.southjerseyreal.estate`, and `southjerseyreal-estate.pages.dev`
- Form backend: Supabase project `sinbxruqlaywvbzcvfli`
- Contact delivery and newsletter double opt-in: Brevo
- Bot protection: Cloudflare Turnstile
- Private content management: Supabase Auth/database/storage at `/admin`

Pushing `main` triggers a Cloudflare Pages deployment. Supabase migrations and Edge Functions are deployed separately with the Supabase CLI as described in the deployment guide. Recovery uses a prior known-good Git revision and Cloudflare Pages deployment; the retired Unraid/GHCR application stack is no longer part of this repository.

## Analytics

The site uses consent-gated GA4 measurement ID `G-97H86MNHP8`. It sends SPA `page_view` events, contact/navigation/link events, and `generate_lead` plus `contact_lead` after a successful contact inquiry. Only the direct `contact_lead` event is configured as the editable lead key event.

The standalone newsletter form emits `newsletter_signup_request` on an accepted request. This replaces the historical `sign_up` event. Both count consented form responses, including possible repeat requests. A visit to `?confirmed=1` can be repeated or shared. Count confirmed website subscribers only from attributable Brevo double opt-in records and report that count as unavailable if those records are missing.

Community-interest tracking sends `community_profile_open` for an individual
town opening, using reviewed public county/town identifiers. Contact events can
carry the last town opened during that consented browser runtime. The context
stays in memory, expires after 30 minutes without tracked activity, and is
cleared when consent is withdrawn. GA4 reporting-field setup and interpretation
are documented in [the deployment guide](docs/cloudflare-pages-supabase-brevo.md#community-interest-analytics).
