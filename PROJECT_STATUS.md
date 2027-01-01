# Poems project status

Updated: 2026-12-31 (America/Toronto)

## Current phase

Phase 3 consent-first first-party analytics is in source/test preparation. It is not complete or deployed. Existing Phase 2 source remains present. No production database or container was changed in this work.

## Phase 3 source implemented

- Additive Prisma models/migration for pseudonymous analytics visitors, sessions, page views, scroll milestones, campaign placeholder records, and settings placeholder records. Generated SQL was compared with `prisma migrate diff` from the pre-Phase-3 schema and matched.
- Signed, purpose-separated opt-in/decline cookies derive from the existing TOTP encryption key. Visitor and session identifiers are HttpOnly and are not set until opt-in. Withdrawal immediately removes session/page/event details and leaves a redacted 24-hour visitor tombstone that rejects in-flight requests.
- Equal accept/decline controls, footer preference link, privacy text, and client event tracker. Tracking excludes `/admin` and `/api`, does not read form values, and sends internal path/title, browser/viewport details, UTM allowlist, referrer origin, approximate visible activity, and scroll milestones only after consent.
- Origin-checked, bounded-schema consent and event endpoints. Event submission rejects bots, requires valid signed consent, excludes signed-in administrators, verifies IDs, validates public poem visibility, and limits heartbeat frequency.
- Server-protected admin overview, visitor/session/page/poem/source/device/geography sections, visitor/session detail pages, Toronto date windows (including custom ranges and DST), aggregate CSV exports with formula-injection neutralization, a campaign link builder, and an admin-only live API/UI polling every 10 seconds.
- Visitor view has 50-row server pagination, pseudonymous reference search, country/device/browser filters, a recent-activity filter, and a phone card layout. Added a real weekday/hour session-start heatmap and measured new/returning browser-reference counts.
- Existing scheduled worker marks sessions ended after 30 minutes idle and deletes detailed sessions/visitors older than 90 days. It is the same scheduler, not another service.
- Tests for consent signature separation, tampering, paths, UA classification, UTM/source sanitization, report range boundaries/DST, CSV safety, and Playwright consent-withdrawal/admin exclusion behavior.

## Important limits and privacy boundary

- IP address, city, ISP, precise location, and personal identity are intentionally not collected. The application shares the Tunnel ingress Docker network; HTTP forwarded headers cannot be independently authenticated at the Next.js boundary with current setup. Do not infer a trusted original client from `CF-Ray`, `CF-IPCountry`, or arbitrary forwarded headers.
- Country-code fields exist in the additive schema for future trusted-proxy work but are not populated by current event ingestion. Geography view therefore reports no inferred location.
- There is no historical aggregate table, verified retention cohort, selectable table columns, automated reporting schedule, Excel/PDF export, or retention settings UI. Country filtering is present but has no results because location is intentionally not populated.
- Engagement is limited to scroll milestones; existing likes/comments/shares are not integrated. Session/reader counts are approximate and depend on cookies. “Live” means recent heartbeat, not proof of present attention.
- Detailed histories are removed after 90 days, so reports over older dates are empty. Aggregates are not retained long term.
- GitHub Actions for `79c6330` exposed the consent/UI assertion and WebKit prefetch-filter problems; follow-up `e526406` fixed those but still failed in WebKit because canceled RSC prefetches surfaced as `pageerror`, and consent withdrawal was captured before the UI had finished unmounting the tracker. Current uncommitted source handles page errors and serializes withdrawal against telemetry. It awaits another isolated CI run. Production migration, backup, and deployment remain unverified.

## Workspace checks so far

- `npx prisma generate`: passed.
- `prisma validate`: passed with an isolated dummy URL (no DB connection made).
- Generated SQL compared with `prisma migrate diff` against the pre-change schema: matched.
- `npm run lint`: passed without errors.
- `npm run typecheck`: passed.
- `npm run test:unit`: 21 passed, 0 failed.
- `npm run build`: passed and listed all analytics page/API routes.
- Playwright listing sees 9 tests across Chromium/Firefox/WebKit. Isolated PostgreSQL migration passed in GitHub Actions. Local Docker API is permission-denied. Dependency audit passed with 0 vulnerabilities; Compose config validation was skipped after E2E failure. Docker image build and production validation depend on the next CI/owner host.

## Git and production

- Branch `main`, starting revision `68ace19 Fix Prisma void deserialization in PostgreSQL advisory lock queries`.
- User has unrelated local edits in Dockerfile, admin CLI, and admin actions (staged/unstaged differences); keep them out of this work and preserve them.
- Phase 3 source is pushed as `79c633050dfce30e938697bacadce8daf5abf859`; follow-up improvements and the first CI fixes are being prepared.
- Production path is `/opt/poems/current`. Use the existing `scripts/deploy.sh`; it backs up and verifies before migration. No interactive host Docker/sudo access is available in this session, so deployment needs the owner’s attended command after CI.

## Next actions

1. Finish the isolated browser/PostgreSQL CI run and fix any failures.
2. Commit and push follow-up reporting improvements; confirm CI again.
3. Owner runs the existing deployment script from clean source after its verified encrypted backup. Verify migration, app/scheduler health, consent flow and dashboard; no production data should be seeded.
4. Continue the missing Phase 3 items or keep them explicitly deferred before describing Phase 3 as complete.
