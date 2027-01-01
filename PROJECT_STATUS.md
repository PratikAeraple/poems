# Poems project status

Updated: 2027-01-01 (America/Toronto)

## Current phase

Phase 3 consent-first first-party analytics is implemented as an initial slice and validated in isolated CI, but remains incomplete and is not deployed. Existing Phase 2 source remains present. No production database or container was changed in this work.

## Phase 3 source implemented

- Additive Prisma models/migration for pseudonymous analytics visitors, sessions, page views, scroll milestones, saved campaign links, and settings placeholder records. Generated SQL was compared with `prisma migrate diff` from the pre-Phase-3 schema and matched.
- Signed, purpose-separated opt-in/decline cookies derive from the existing TOTP encryption key. Visitor and session identifiers are HttpOnly and are not set until opt-in. Withdrawal immediately removes session/page/event details and leaves a redacted 24-hour visitor tombstone that rejects in-flight requests.
- Equal accept/decline controls, footer preference link, privacy text, and client event tracker. Tracking excludes `/admin` and `/api`, does not read form values, and sends internal path/title, browser/viewport details, UTM allowlist, referrer origin, approximate visible activity, and scroll milestones only after consent.
- Origin-checked, bounded-schema consent and event endpoints. Event submission rejects bots, requires valid signed consent, excludes signed-in administrators, verifies IDs, validates public poem visibility, and limits heartbeat frequency.
- Server-protected admin overview, visitor/session/page/poem/source/device/geography sections, visitor/session detail pages, Toronto date windows (including custom ranges and DST), aggregate CSV exports with formula-injection neutralization, and an admin-only live API/UI polling every 10 seconds. Campaign links can be saved by authenticated admins with same-origin protection and show consented session counts for the selected period.
- Visitor view has 50-row server pagination, pseudonymous reference search, country/device/browser filters, a recent-activity filter, and a phone card layout. Added a real weekday/hour session-start heatmap and measured new/returning browser-reference counts.
- Overview includes preceding-period comparisons plus measured average active session time, pages per session, new/returning browser references, a clearly labeled scroll-completion estimate, and top collection/source metrics derived from recorded page views and sessions.
- Existing scheduled worker marks sessions ended after 30 minutes idle and deletes detailed sessions/visitors older than 90 days. It is the same scheduler, not another service.
- Authenticated same-origin campaign creation stores an internal destination and allowlisted UTM parameters; the sources page lists saved links and counts matching consented sessions for the reporting period. Anonymous campaign writes are denied. Campaign names and public links are never accepted as raw HTML.
- Administrators can configure detailed retention from 7 to 365 days. Inputs are bounded server-side and updates are audit logged. The scheduler applies a changed policy on its next retention pass; increasing the period never restores data already deleted.
- Tests for consent signature separation, tampering, paths, UA classification, UTM/source sanitization, report range boundaries/DST, CSV safety, Playwright consent-withdrawal/admin exclusion behavior, campaign-write authorization, and admin campaign save/reload behavior.
- Retention range/fallback/cutoff unit tests and browser checks for anonymous settings denial and authenticated setting persistence.

## Important limits and privacy boundary

- IP address, city, ISP, precise location, and personal identity are intentionally not collected. The application shares the Tunnel ingress Docker network; HTTP forwarded headers cannot be independently authenticated at the Next.js boundary with current setup. Do not infer a trusted original client from `CF-Ray`, `CF-IPCountry`, or arbitrary forwarded headers.
- Country-code fields exist in the additive schema for future trusted-proxy work but are not populated by current event ingestion. Geography view therefore reports no inferred location.
- There is no historical aggregate table, verified retention cohort, selectable table columns, automated reporting schedule, or Excel/PDF export. Retention is configurable from 7 to 365 days. Country filtering is present but has no results because location is intentionally not populated.
- Engagement is limited to scroll milestones; existing likes/comments/shares are not integrated. Session/reader counts are approximate and depend on cookies. “Live” means recent heartbeat, not proof of present attention.
- Detailed histories default to 90 days and are removed according to the configured policy. Reports over older dates are empty. Aggregates are not retained long term.
- GitHub Actions run `53062203359` passed on `5b74c49`, including isolated PostgreSQL migration, lint, typecheck, 21 unit tests, build, 9 Playwright tests across Chromium/Firefox/WebKit, Compose validation, and production Docker image build. Run `53062893698` failed only because the three browser projects shared a mutable retention setting in one test database; this was a test isolation race, and a fix that limits the write to Chromium is pending a fresh CI run. Production migration, backup, and deployment remain unverified.

## Workspace checks so far

- `npx prisma generate`: passed.
- `prisma validate`: passed with an isolated dummy URL (no DB connection made).
- Generated SQL compared with `prisma migrate diff` against the pre-change schema: matched.
- `npm run lint`: passed without errors.
- `npm run typecheck`: passed.
- `npm run test:unit`: 23 passed, 0 failed after retention-policy tests were added.
- `npm run build`: passed and listed all analytics page/API routes.
- `npm audit --audit-level=high`: 0 vulnerabilities. Compose validation requires the project placeholder env file; no production env values are available in this checkout. A direct local Playwright run could not start because its required isolated PostgreSQL-backed web server was unavailable; GitHub Actions is the configured isolated browser/migration environment. Earlier CI passed the 9 Playwright tests across Chromium/Firefox/WebKit, isolated PostgreSQL migration, Compose configuration, and Docker image build. Read-only public checks returned HTTP 200 for the site and health endpoint; unauthenticated admin traffic was redirected to Cloudflare Access. Local Docker API access is permission-denied and `/opt/poems/current` is not readable in this session, so production runtime checks require the attended host deployment.

## Git and production

- Branch `main`, latest pushed revision: `fbccc1411ab926e60c5196c16303312267be5c44`; the shared-database browser-test fix and its status note are local and uncommitted. Historical `Dockerfile`, CLI, and admin action work is preserved.
- Production path is `/opt/poems/current`. Use the existing `scripts/deploy.sh`; it backs up and verifies before migration. No interactive host Docker/sudo access is available in this session, so deployment needs the owner’s attended command after CI.

## Next actions

1. Continue the outstanding Phase 3 work: long-term aggregates, fuller cohort/retention and engagement analytics, additional filters, geographic data behind a trustworthy proxy boundary, interactive graphs, and richer reports.
2. From the clean project checkout, the owner must run `sudo ./scripts/deploy.sh` to create/verify the production backup, apply the additive migration, deploy, and run the script's post-deploy health and isolated restore checks.
3. Verify live consent withdrawal, analytics ingestion, admin pages, and scheduled cleanup after deployment; Phase 3 must remain marked incomplete until these checks and the remaining features are completed.
