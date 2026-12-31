# Poems project status

Updated: 2026-12-30

## Current phase

Initial application foundation and a usable secure writing/publishing slice. This is not the complete scope in the master request.

## Implemented in source

- Next.js App Router/TypeScript app, responsive editorial home/archive/individual-poem pages, dark/light toggle, empty production state, Hindi/Marathi/Urdu language metadata and RTL poem rendering.
- PostgreSQL and Prisma schema/migration for administrators, database sessions, poems, revisions, collections, site settings, audit events, and login throttles.
- Password + TOTP login, Argon2id, AES-GCM encrypted TOTP seed, hashed session tokens, origin checks, 12-hour sessions, CLI-only first admin init/reset.
- Draft creation/edit/publish, archive, restore-to-draft, move-to-trash, published-only public fetches, SEO metadata, sitemap, robots, basic copy/print deterrence.
- Isolated Compose source, non-root runtime, separate database network/least-privilege runtime role, protected host configuration template, immutable source-tag image deploy script, health check, local encrypted DB backup/restore and daily timer definitions.
- GitHub CI source is configured for lint/typecheck/unit/migration/build/audit/Playwright/Docker image checks.

## Verified locally so far

- Prisma Client generated and the initial migration SQL was generated from the schema.
- Unit tests: 5 passed, including TOTP ciphertext tamper rejection and encrypted snapshot tamper rejection.
- Lint and TypeScript checks passed in the last run; Next.js production build passed with database URL build placeholders. No database was contacted by that build.
- `npm audit`: 0 vulnerabilities after updating esbuild and pinning safe Prisma transitive overrides.
- Host has no Docker socket access in this session and no local PostgreSQL client/server. E2E/integration and production-image tests are configured for CI but not locally run yet.
- Source checkout began empty. No production poems, database, credentials, or route configuration exist in this repo.

## Not implemented yet

- Collections/category/tag admin management, search and archive filters, scheduling worker, automatic draft recovery, revision restore/compare, password-protected/unlisted/private poem flows, media upload/library.
- Public comments, guestbook, contact/private messages, reader accounts.
- Consent-first analytics, visitors/live analytics, geolocation, individual poem analytics, exports.
- Full configurable content protection/settings, protection event telemetry, configured watermark UI, content card and book manuscript generators.
- Automated host/Cloudflare deployment, public hostname route, Cloudflare Access app/policies, monitoring monitor registration.
- Independent/off-site backups; current design is same-host encrypted snapshots and needs a separate owner-controlled backup server/key copy.

## Current blockers

- Production `poems.brutehack.com` did not resolve in initial read-only check; no route was changed.
- Session has no interactive sudo or Docker socket access. Installer, DB migration, persistent volume, backup service/timer, tunnel route, DNS, and live admin checks cannot be honestly reported as completed until an owner-attended privileged deployment.
- First administrator must be initialized interactively and authenticator enrollment stored by the owner.
- Before deploy, inspect exact Cloudflare route/DNS conflict and only then publish the route.

## Next

1. Finish unit/E2E/production-image tests and fix every failure.
2. Create and push the authorized public `PratikAeraple/poems` repo; confirm CI.
3. Owner-run `sudo ./scripts/install-host.sh`, then deploy after confirming no route conflict.
4. Create first admin from terminal; owner enrolls TOTP.
5. Verify public HTTPS, admin auth, DB persistence, encrypted snapshot, isolated restore, and service health.
6. Continue feature phases without turning incomplete sections into fake controls or analytics.
