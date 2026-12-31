# Poems project status

Updated: 2026-12-30 (America/Toronto)

## Current phase

Initial application foundation and a usable secure writing/publishing slice. This is not the complete scope in the master request.

## Implemented in source

- Next.js App Router/TypeScript app, responsive editorial home/archive/search/random/individual-poem and collection pages, dark/light toggle, mobile navigation, empty production state, Hindi/Marathi/Urdu language metadata and RTL poem rendering.
- PostgreSQL and Prisma schema/migration for administrators, database sessions, poems, revisions, collections, site settings, audit events, and login throttles.
- Password + TOTP login, Argon2id, AES-GCM encrypted TOTP seed, hashed session tokens, origin checks, 12-hour sessions, CLI-only first admin init/reset.
- Draft creation/edit/publish/schedule, archive, restore-to-draft, move-to-trash, published-only public fetches, SEO metadata, sitemap, robots, basic copy/print deterrence, collection creation/visibility/assignment/public pages, public search limited to published public writing, and a health-checked scheduled-publication worker.
- Isolated Compose source, non-root runtime, separate database network/least-privilege runtime role, protected host configuration template, immutable source-tag image deploy script, health check, local encrypted DB backup/restore and daily timer definitions.
- GitHub CI source is configured for lint/typecheck/unit/migration/build/audit/Playwright/Docker image checks.

## Verified locally so far

- Prisma Client generated and the initial migration SQL was generated from the schema.
- Unit tests: 7 passed, including TOTP ciphertext tamper rejection, encrypted snapshot tamper rejection, production-secure cookie defaults, and Toronto wall-time scheduling.
- Lint and TypeScript checks passed in the last run; Next.js production build passed with database URL build placeholders. No database was contacted by that build.
- `npm audit`: 0 vulnerabilities after updating esbuild and pinning safe Prisma transitive overrides.
- Latest source revision: `c28fd867e12c815ec881b3c34a01385d66b4e64b` (`build: install openssl before prisma generation`). Local lint, typecheck, 7 unit tests, production build, dependency audit (0 findings), Compose validation, and `git diff --check` passed.
- GitHub Actions passed on that revision: disposable PostgreSQL migration; 6 Playwright tests across Chromium, Firefox and WebKit; Compose configuration validation; and production Docker image build. CI run: `52900330487`.
- Host Docker is installed but this session cannot access `/var/run/docker.sock`; non-interactive sudo reports that interactive authentication is required. No production container or database has been changed.
- Source checkout began empty. No production poems, database, credentials, or route configuration exist in this repo.

## Not implemented yet

- Category/tag admin management, archive filters, automatic draft recovery, revision restore/compare, password-protected/unlisted/private poem flows, media upload/library.
- Public comments, guestbook, contact/private messages, reader accounts.
- Consent-first analytics, visitors/live analytics, geolocation, individual poem analytics, exports.
- Full configurable content protection/settings, protection event telemetry, configured watermark UI, content card and book manuscript generators.
- Automated host/Cloudflare deployment, public hostname Tunnel route/DNS, monitoring monitor registration. An exact `/admin*` Cloudflare Access application has been created for the owner using the existing One-time PIN provider; the route remains unpublished pending a healthy origin.
- Independent/off-site backups; current design is same-host encrypted snapshots and needs a separate owner-controlled backup server/key copy.

## Current blockers

- Production `poems.brutehack.com` has no DNS record or Tunnel route yet; the exact admin Access boundary is staged, but no website traffic is routed to the not-yet-running origin.
- Session has no interactive sudo or Docker socket access. Installer, DB migration, persistent volume, backup service/timer, tunnel route, DNS, and live admin checks cannot be honestly reported as completed until an owner-attended privileged deployment.
- First administrator must be initialized interactively and authenticator enrollment stored by the owner.
- Before deploy, inspect exact Cloudflare route/DNS conflict and only then publish the route.

## Next

1. Finish CI browser and production-image tests; fix every failure.
2. Owner-run `sudo ./scripts/install-host.sh` and `sudo ./scripts/deploy.sh` from this clean checkout.
3. Create the first admin from the terminal; owner enrolls TOTP.
4. After app and tunnel network health pass, append the exact Poems origin to the existing Tunnel and create the proxied tunnel DNS record; preserve every existing route.
5. Verify public HTTPS, Access login, DB persistence, encrypted snapshot, isolated restore, and service health.
6. Continue the remaining feature phases without turning incomplete sections into fake controls or analytics.
