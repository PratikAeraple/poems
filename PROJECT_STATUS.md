# Poems project status

Updated: 2026-12-31 (America/Toronto)

## Current phase

Phase 2 implementation in progress. This source update adds multi-administrator foundations, Simran branding/settings, Punjabi/Gurmukhi language selection, and an allowlisted structured writing editor. It is not the complete master scope.

## Implemented in this source update

- Additive `AdminRole` migration (`OWNER`, `DEVELOPER`) preserving current credentials and sessions. Admin list, role change, disable/restore, immediate session revocation on disable, last-active-owner guard serialized with a PostgreSQL advisory lock, and audit events.
- Interactive CLI `admin:create` provisions an independent account only after TOTP enrollment code verification. Added list, disable, role, password-only reset, TOTP-only reset, combined reset, and session revocation. Sensitive operations identify an active operator for the audit event; no credentials are logged.
- Added a paginated activity log with actor, action, resource category, Toronto timestamp, and recorded outcome. It does not display raw audit details, credentials, or private poem content.
- DB-backed editable site name, published author, tagline, introduction, biography, and copyright; public metadata, header, footer, About/Copyright pages, login label, and watermarks use configured Simran identity. Existing admin credentials are not touched.
- Additive rich-content JSON columns on poems and revisions, keeping the existing plain-text content field for search and legacy content. Tiptap editor includes font family/size, paragraph/title/heading, bold/italic/underline/strike, color, left/center/right/justified alignment, quote, lists, undo/redo, clear-formatting, and word count. The server validates a restricted document schema and public rendering uses React allowlists rather than arbitrary HTML.
- Punjabi/Gurmukhi writing option plus existing English, Hindi, Marathi, Urdu, Hinglish, and other Unicode support; Noto Sans/Serif Devanagari, Noto Sans/Serif Gurmukhi, and Noto Nastaliq Urdu fonts are served from the application bundle.
- Structured editor regression tests for legacy whitespace, Unicode/stanzas, rendering, unsupported nodes, unsafe styles, and size limits.

## Verified in this workspace

- Prisma schema formatted and Prisma Client generated.
- TypeScript and ESLint passed after the latest feature changes.
- Unit tests: 12 passed, 0 failed, including rich-content validation and safe rendering.
- Next production build and dependency audit passed after the structured editor and self-hosted fonts were added.
- Earlier public checks observed HTTPS 200 at `https://poems.brutehack.com`, `/api/healthz` `{"status":"ok"}`, and `/admin` redirecting to Cloudflare Access. These do not identify the current production revision or prove production database migration state.
- Host Docker socket is inaccessible to this process and sudo requires interactive authentication. No production database, container, or files were changed.

## Must be completed before production use of this update

- Run CI on the pushed commit: fresh PostgreSQL migrations, browser workflow, production Docker image, Compose validation, dependency audit.
- From BruteHost, run the reviewed deployment script. It makes and verifies a protected database backup before applying additive migrations, then checks app/scheduler health and isolated restore.
- Confirm actual deployed migration, container revision/health, and both admin accounts in the production DB. Existing account identity must be checked before calling it Simran’s Owner account. Create Pratik’s separate Developer account using `admin:create`; no account was created from this session.
- Test TOTP enrollment/account creation in the real interactive terminal, admin role screens, and production login for each account.

## Not implemented yet

- Full premium writing studio scope: autosave/crash recovery, revision compare/restore and conflicts, font sizes/spacing/indentation, stanza templates/translations, images/media library, links, tables, footnotes, export, and responsive visual/keyboard workflow review.
- Reader accounts, email verification/Google auth, favourites, comments, guestbook, private messages, notifications, contact workflow, media management.
- Consent-first analytics, visitor management, live activity, location data, exports and retention jobs. No analytics or visitor metrics are fabricated.
- Full configurable protection/watermark control panel and event dashboard; practical browser deterrence remains limited and cannot block OS capture.
- Appearance panel beyond core site identity; detailed SEO, appearance, privacy, backups, system health, content management and security settings.
- Poetry card and complete book manuscript generators, exports, copyright/authorship report, richer admin audit-log UI.
- Browser/physical-device rendering of the self-hosted fonts still needs visual review on iOS Safari, Android Chrome, and desktop platforms.

## Deployment and recovery

Production path (owner supplied): `/opt/poems/current`; source checkout: `/home/pratikaeraple/projects/poems`. Use the existing deploy script and services only. `scripts/deploy.sh` takes an encrypted DB backup before migrations, verifies app and scheduler health, takes a post-deploy snapshot, restores to an isolated DB for verification, then enables the existing timer. No host installation, route, tunnel, or backup configuration was changed in this phase.

## Next

1. Finish local production build and E2E validation; push source.
2. Verify GitHub Actions.
3. Owner-run `sudo ./scripts/deploy.sh` from the clean source checkout on BruteHost.
4. On BruteHost, list administrators, identify Simran’s current account, and create the separate Developer account interactively.
5. Verify live production migrations, login/TOTP, editor persistence, existing poems, scheduler, backup timer/restore and unrelated services.
6. Continue remaining Phase 2 features in priority order without labeling unfinished screens as done.
