# Poems — Words by Simran

The installable public site uses locally generated 192px and 512px PNG icons plus a 180px Apple touch icon. Regenerate these assets from the repository's original SVG mark with `npm run icons:generate`; no external asset service is required.

A self-hosted literary publishing platform for Simran’s original writing. Pratik Aeraple maintains the source and infrastructure. The production site is served at [poems.brutehack.com](https://poems.brutehack.com); production poems, database contents, environment files, backup archives, and visitor data never belong in Git.

## Current product slice

- Editorial public home, poem archive, title/content search, random public writing, individual reading pages, collections, privacy/copyright pages, responsive navigation, and configurable database-backed public branding.
- Password + TOTP administrator login, Argon2id password hashing, opaque database-backed sessions, login throttling, same-origin mutations, encrypted TOTP secrets, and independent administrator accounts with Owner and Developer/Super Administrator roles.
- Interactive administrator commands for account creation, password/TOTP reset, role changes, disabling, and session revocation. New accounts must verify a TOTP code before creation; setup material is shown once in the interactive terminal.
- Draft, publish, schedule, edit, archive, restore, and trash workflows; SHA-256 revision history; owner-managed collections; settings for site name, author, introduction, biography, and copyright.
- Structured Tiptap writing with a restricted formatting schema, validated server persistence and safe React rendering, while retaining plain text for search and legacy content. English, Hindi, Marathi, Punjabi/Gurmukhi, Urdu, Hinglish, and other Unicode writing are accepted; Urdu is rendered RTL.
- PostgreSQL, isolated Docker Compose service networks, a scheduled-publication worker, CI, encrypted database backup scripts, and a daily timer enabled only after an initial backup and isolated restore.
- Consent-first, first-party analytics: signed opt-in cookies, page/session/active-time/scroll events, admin exclusion, visitor/session profiles and internal page journeys, 10-second live view, date and activity filters, aggregate CSV/XLSX/PDF reports, campaign link builder, accessible device/source/poem breakdowns, and 90-day detail cleanup in the existing scheduler. Minimum page-view and active-minute session filters preserve their settings through pagination.
- Administrator media library with private-by-default PNG/JPEG/WebP uploads, signature and size checks, a bounded storage quota, explicit public access, audited metadata changes, non-destructive crop/resize derivatives, and encrypted media snapshots.

Analytics is an incremental slice, not a complete commercial analytics suite. This implementation does not collect IP addresses, city, ISP, exact location, external browsing history, or identifying names. It cannot safely trust forwarded geography headers through the shared Tunnel ingress. Visitor pagination and basic filters, a session-start hour/day heatmap, estimated new/returning browser-reference counts, persisted campaign links with retained consented session, page-view, and average active-session reporting, and an administrator-configurable 7–365 day detail retention policy are available. The scheduler preserves long-term daily totals for page/poem opens, scroll-completion milestones, active seconds, and source sessions before deleting expired detail. Weekly 7/30-day return cohorts use retained first-seen/session data with maturity-specific denominators and chronological rate charts; saved campaigns show retained consented session counts. Campaign metrics are not inferred from archive dimensions that were not retained. Local GeoLite file status and restricted update-service source are prepared, but local databases do not establish trusted origin identity and location collection remains disabled; scheduled report delivery is not implemented. Aggregate CSV, XLSX, and PDF exports are available; PDF adds a measured top-10 chart, and exports omit personal visitor details. Detailed history defaults to 90 days; withdrawn details are deleted immediately and a redacted tombstone is removed after 24 hours. Reader accounts support verified email signup/reset when SMTP is configured, password sign-in, signed-in password change with revocation of all sessions, revocable database-backed sessions, private saved-poem lists, self-service account deletion, and optional Google OAuth. Google sign-in is hidden unless the dedicated client ID and secret are configured, requires a Google-verified email, and never auto-links an existing password account by matching email. Verification, reset, and email-change delivery remain unavailable until SMTP is configured. The writing studio includes safe internal poem and HTTPS hyperlinks, locally hosted editorial, sans-serif, and handwriting typefaces and supports bounded per-paragraph spacing before/after and automatic/left-to-right/right-to-left block direction, alongside line spacing, alignment, and indentation; these safe attributes render publicly and carry into author PDF/DOCX exports. It can insert structured media-library images with alt text and captions. Uploads are decoded and re-encoded to strip metadata, auto-rotate, and bound the longest image dimension to 2400px; PNG, JPEG, and WebP output retain their declared format. Public publishing requires each referenced asset to be explicitly public, and assets used by published or scheduled poems cannot be switched back to private. The media library has bounded search, public/private filters, pagination, and reference counts for current writing, saved revisions, and private book snapshots. Unreferenced assets can be permanently deleted after confirmation; deletion checks every stored rich-text snapshot in a transaction coordinated with editor and book reference locks. A private contact form and authenticated inbox now store reader messages without SMTP; administrators can search, paginate, and mark messages read/unread, archived, or spam. Messages can be permanently deleted by an administrator with a confirmation and audit event; automatic retention is not implemented. Appearance settings now include persisted editorial headings and default poem line spacing with bounded font/spacing values and live light/dark previews. The book studio stores private snapshots, chapters, ordering, and page-break preferences with EPUB, DOCX, PDF, Markdown, and text exports; saved projects now include editable preface, acknowledgements, and copyright-page notice. Browser deterrence cannot prevent operating-system screenshots or guarantee that public text cannot be extracted.

## Local development

Optional local GeoLite status and the trust boundary requirements are documented in [GEOIP.md](GEOIP.md); geographic collection remains disabled until the project origin is verified.

Requirements: Node.js 24, npm 11, PostgreSQL 17.

```sh
npm ci
cp .env.example .env
# Set a local DATABASE_URL and a random 32-byte base64 POEMS_TOTP_ENCRYPTION_KEY.
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Checks: `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, and `npm run test:e2e` against a separate disposable database named `poems_test`. The fixture script refuses other databases.

## Production

The existing BruteHost application is deployed behind the existing private Cloudflare Tunnel ingress network. Compose publishes no host ports. Public HTTPS and `/api/healthz` were externally reachable during the latest audit; the production container revision and live database migration state require host-side Docker access and are not inferred from those HTTP checks. Deployment instructions are in [Deployment](DEPLOYMENT.md); production deployment creates a protected database backup before migration.

## Ownership and rights

No open-source license is applied. Source and infrastructure are maintained by Pratik Aeraple. Simran owns the published literary identity and original writing. No unpublished writing or production content is included in this repository.


Author exports are available under **Admin → Author exports**. Individual text, Markdown, and structured JSON downloads include a content checksum; downloaded files may contain unpublished writing and must be stored privately. See [EXPORTS.md](EXPORTS.md).
 Readers can also appreciate and undo an appreciation on public poems without creating an account; the feature is separate from optional analytics.

The responsive writing toolbar, desktop/phone reading preview, and tab-local draft recovery are documented in [WRITING_STUDIO.md](WRITING_STUDIO.md).


The administrator System Health and Backup Status pages are read-only. They show database and scheduler health plus sanitized backup verification metadata when the owner-run deployment has published it. The dashboard cannot invoke host commands or read encryption keys/archives. Source now includes encrypted media snapshots and isolated media restoration; this change is not production verified until the owner deploys it.

## System status screens

Administrators can open **System health** and **Backup status** from the dashboard navigation. These are read-only views: the app reads its live database query, media metadata totals, the scheduler's timestamp heartbeat, a release revision, and a small host-written record confirming encrypted database and media archives passed authentication and structural checks. The app cannot read the archives or backup key, and it cannot start host services. Before this source is owner-deployed, these values can show unavailable.
