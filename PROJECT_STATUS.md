# Poems project status

Updated: 2026-12-31 (America/Toronto)

## Current phase

Phase 3 consent-first first-party analytics is in source/test preparation. It is not complete or deployed. Existing Phase 2 source remains present. No production database or container was changed in this work.

## Phase 3 source implemented

- Additive Prisma models/migration for pseudonymous analytics visitors, sessions, page views, scroll milestones, campaign placeholder records, and settings placeholder records. Generated SQL was compared with `prisma migrate diff` from the pre-Phase-3 schema and matched.
- Signed, purpose-separated opt-in/decline cookies derive from the existing TOTP encryption key. Visitor and session identifiers are HttpOnly and are not set until opt-in. Withdrawal removes the associated visitor and cascaded details.
- Equal accept/decline controls, footer preference link, privacy text, and client event tracker. Tracking excludes `/admin` and `/api`, does not read form values, and sends internal path/title, browser/viewport details, UTM allowlist, referrer origin, approximate visible activity, and scroll milestones only after consent.
- Origin-checked, bounded-schema consent and event endpoints. Event submission rejects bots, requires valid signed consent, excludes signed-in administrators, verifies IDs, validates public poem visibility, and limits heartbeat frequency.
- Server-protected admin overview, visitor/session/page/poem/source/device/country sections, visitor/session detail pages, Toronto date windows (including custom ranges and DST), aggregate CSV exports with formula-injection neutralization, and an admin-only live API/UI polling every 10 seconds.
- Existing scheduled worker marks sessions ended after 30 minutes idle and deletes detailed sessions/visitors older than 90 days. It is the same scheduler, not another service.
- Tests for consent signature separation, tampering, paths, UA classification, UTM/source sanitization, report range boundaries/DST, CSV safety, and Playwright consent-withdrawal/admin exclusion behavior.

## Important limits and privacy boundary

- IP address, city, ISP, precise location, and personal identity are intentionally not collected. The application shares the Tunnel ingress Docker network; HTTP forwarded headers cannot be independently authenticated at the Next.js boundary with current setup. Do not infer a trusted original client from `CF-Ray`, `CF-IPCountry`, or arbitrary forwarded headers.
- Country-code fields exist in the additive schema for future trusted-proxy work but are not populated by current event ingestion. Geography view therefore reports no inferred location.
- There is no hourly heatmap, historical aggregate table, verified retention cohort, visitor table pagination, selectable columns, filters beyond reporting period, automated reporting schedule, Excel/PDF export, or retention settings UI.
- Engagement is limited to scroll milestones; existing likes/comments/shares are not integrated. Session/reader counts are approximate and depend on cookies. “Live” means recent heartbeat, not proof of present attention.
- Detailed histories are removed after 90 days, so reports over older dates are empty. Aggregates are not retained long term.
- The consent Playwright test was added but has not been executed in this workspace because no disposable PostgreSQL/Compose test service is available. Production migration, backup, and deployment remain unverified.

## Workspace checks so far

- `npx prisma generate`: passed.
- `prisma validate`: passed with an isolated dummy URL (no DB connection made).
- Generated SQL compared with `prisma migrate diff` against the pre-change schema: matched.
- `npm run lint`: passed without errors (one unused setting warning was removed after this run; rerun required).
- `npm run typecheck`: passed.
- `npm run test:unit`: 19 passed, 0 failed.
- `npm run build`: passed and listed all analytics page/API routes.
- Playwright, isolated migration against PostgreSQL, dependency audit, Compose/image build, GitHub Actions and production validation are pending.

## Git and production

- Branch `main`, starting revision `68ace19 Fix Prisma void deserialization in PostgreSQL advisory lock queries`.
- User has unrelated local edits in Dockerfile, admin CLI, and admin actions (staged/unstaged differences); keep them out of this work and preserve them.
- A private separate temporary Git index is required because the workspace index is inaccessible. No Phase 3 commit or push has yet been completed.
- Production path is `/opt/poems/current`. Use the existing `scripts/deploy.sh`; it backs up and verifies before migration. No interactive host Docker/sudo access is available in this session, so deployment needs the owner’s attended command after CI.

## Next actions

1. Finish source review, remove unused schema placeholders if not used, rerun lint/typecheck/unit/build and E2E against disposable PostgreSQL.
2. Validate Docker Compose and image, dependency audit, CI.
3. Use a separate Git index to stage only Phase 3 files, inspect all staged changes/secrets, commit and push; confirm GitHub Actions.
4. Owner runs the existing deployment script from clean source after a backup. Verify post-migration DB, app/scheduler health, live consent flow and dashboard; no production data should be seeded.
5. Add missing analytics items or explicitly keep them in this status before describing Phase 3 as complete.
