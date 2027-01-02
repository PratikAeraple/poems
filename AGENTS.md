# Project instructions

## Purpose and current state
Poems is Simran's self-hosted literary publishing platform. Pratik Aeraple is the developer and infrastructure maintainer. Current product state and non-implemented phases are recorded in `PROJECT_STATUS.md`. Do not use fictional writing, simulated production readers, or fabricated analytics.

## Stack and architecture
- Next.js App Router, React, strict TypeScript, PostgreSQL, Prisma 6, Argon2id, TOTP, Docker Compose.
- Public pages query only published, public, currently released poems.
- `/admin` uses database-backed sessions and requires password plus TOTP. No public admin registration exists.
- Production runtime is outside Git under `/opt/poems`; runtime env, media, DB files, and backups are never committed.
- Docker application has no published host port and joins only the existing private Tunnel ingress network plus an internal PostgreSQL network.

## Coding standards
- Validate all inputs on the server with Zod; escape output through React and never render unsanitized HTML.
- Keep admin checks inside every server action and protected route. Mutations must verify same-origin requests.
- Use Argon2id for admin passwords, hash session tokens at rest, encrypt TOTP seeds with AES-256-GCM, and never log authentication material.
- Preserve Unicode, RTL text, indentation, punctuation, stanza spacing, and original line breaks.
- Current writing taxonomy is `Collection`/`PoemCollection`. Legacy `Category`/`Tag` and guestbook/saved-reader records remain in the database for recoverability, but the active UI/actions do not create or mutate them. The category-to-collection migration is additive and preserves legacy rows and links; never remove those historical tables as part of UI cleanup.
- Public content is never used as an analytics fixture. Optional tracking requires a signed consent cookie; decline/withdraw removes that browser reference's rows. Admin page visits are excluded. Do not trust Cloudflare headers as original-client proof from the shared ingress network, and do not add IP/location collection without a verifiable proxy boundary.
- Public author identity and default site branding are Simran. Do not change administrator identities or credentials as part of branding work. Branding settings are database-backed.
- Rich writing is stored as validated Tiptap JSON plus a plain-text representation. Keep the renderer allowlisted, reject arbitrary HTML/URLs/styles, and preserve legacy line/stanza breaks when importing plain text.
- Book projects store private writing snapshots in `BookProject` / `BookSection` / `BookEntry`; source poem updates must not silently alter a saved manuscript. All book exports are admin-only and use private no-store responses. Keep XML output escaped and preserve stanza breaks/Unicode.
- Existing administrators become Owner only via the additive role default. Do not assume which account belongs to Simran without checking the production database. The Developer/Super Administrator account is created independently through the interactive CLI.
- Make status and feature availability honest. Avoid dead controls and placeholder metrics.
- Keep dependencies pinned in `package-lock.json`; run audit, tests, lint, typecheck, and production build before release.

## Database changes
- Make migrations additive where practical and review generated SQL.
- Never reset or seed a production database. The E2E seeder refuses any database except the explicitly named disposable `poems_test` database and requires `POEMS_TEST_MODE=1`.
- Back up before production migrations and validate encrypted backup archives. A same-server snapshot is not an independent backup.

## Commands
- `npm run lint`
- `npm run typecheck`
- `npm run test:unit`
- `bash scripts/runtime-smoke.sh` (CI only; refuses non-`poems_test` databases and tests the built production image)
- `npx prisma migrate deploy`
- `npm run build`
- `npm run test:e2e` (requires a disposable migrated test database and Playwright Chromium)
- `npm audit --audit-level=high`

## Deployment and security
- Production Compose is published only to the named existing internal Tunnel network; do not add `ports`, host networking, a public database, broad Cloudflare access, or credentials to a workflow.
- CI must not deploy or receive host credentials. Deployments are owner-run using the reviewed script until a restricted safe deployment mechanism is separately established.
- Do not expose private poems, admin data, environment variables, database URLs, visitor data, or TOTP/session material in public metadata, logs, tests, screenshots, or Git.
- Browser content deterrence is not complete protection against screenshots, OS-level capture, or extracting publicly delivered text.

## Continuity
Update `PROJECT_STATUS.md` and `CHANGELOG.md` when a phase changes. Do not claim an item is deployed or verified without production evidence.
