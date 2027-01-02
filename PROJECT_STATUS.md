
## Current source checkpoint — 2027-01-02

Reader account settings now provide an authenticated password change for accounts with a local password: verify the current Argon2id credential, rate-limit attempts, update via compare-and-set, and revoke all sessions. Password login rechecks the current email and credential hash under a row lock so stale concurrent logins cannot survive password or email changes. Google-only accounts without a password fail with a clear unavailable state. E2E coverage is in the next exact-revision CI; production is unchanged.

## Current source checkpoint — 2027-01-02

Book projects now persist editable preface, acknowledgements, and a custom copyright-page notice. The fields are carried through create, update, duplicate, private preview, plain text, Markdown, EPUB, DOCX, and print-PDF exports; empty notices use the author and current year. The additive migration is `20270102110000_book_front_matter`. Local lint, typecheck, 132 unit tests, Prisma validation/client generation, optimized build, dependency audit, shell checks, and secret scan pass. CI is pending after correcting a strict-mode browser assertion surfaced by the preceding run. This is source-only; production migration/deployment remains owner-run.

## Current source checkpoint — 2027-01-02

Optional administrator email notices are now per-admin opt-in and gated by the existing protected SMTP configuration. The scheduler processes generic, content-free dashboard notices with bounded retries; no reader message or submission details are included. SMTP-unavailable state is shown in settings and server-side enabling is rejected. Additive migration and browser coverage are included; lint, typecheck, unit tests, schema validation, build, audit, and secret scan pass locally. Exact CI is pending.

## Current source checkpoint — 2027-01-02

A public access/correction/deletion request workflow and private administrator review queue are implemented with an additive migration. Identity-check progression is enforced on the server, completion is rejected until identity is marked verified, every status change is audited, request notifications contain no contact data, and closed requests expire after 180 days. The queue does not perform data disclosure or deletion automatically. Browser coverage exercises cross-origin rejection, submission, review transitions, and completion. Local validation and exact CI are pending. Production has not been accessed.

# Poems project status

## Final UI/UX release gate — 2027-01-02

The current user request authorizes production deployment and supersedes historical source-only/owner-run notes below. CI `53272923376` passed all non-browser checks. CI `53273927067` passed book reorder and 18 other Chromium cases, then showed the writer E2E needed to close its Link disclosure after checking unsafe URL rejection before opening Details. The writer toolbar now dismisses disclosures on outside pointer and Escape. CI showed the close-handler effect ran before the Tiptap toolbar ref existed, so it never attached listeners. Its dependency now retries after the editor mounts; the browser regression confirms Escape closes all nested menus before Details is activated. E2E now uses keyboard selection and browser back navigation instead of stale DOM-range and Cancel-link assumptions. Mobile selection is made while the formatting toolbar is collapsed, then tools reopen without losing selection. The first font-picker regression now uses the editor’s Ctrl+A selection because the paragraph-only selection did not reliably survive the font menu interaction. The font flow passed; a mobile toggle assertion was case-sensitive against the toggled “Close formatting tools” label and now matches both states. Verify green CI for the exact revision before using the authorized release workflow. Production is not verified at the latest source revision.

## Final UI/UX release gate — 2027-01-02

The current user request authorizes production deployment and supersedes historical source-only/owner-run notes below. CI `53272923376` passed all non-browser checks; its two browser findings were corrected locally: the reorder action returns the canonical book URL (the E2E now asserts changed order), and the special-character disclosure is closed before opening the overlapping Emoji disclosure. Push and verify green CI for this exact revision before using the authorized release workflow. Production is not yet verified at the latest source revision.

## Current UI and taxonomy cleanup — 2027-01-02

- Replaced category/tag editing taxonomy with Collections for new and edited poems. The additive migration copies category metadata and poem links into matching/new collections, retains all historical category records and links, preserves existing destination titles/order on slug collisions, and makes a merged destination hidden if either source was hidden. A guarded synthetic `poems_test` migration test covers collision and new-slug paths; CI runs it after migrations.
- Removed Tags, Guestbook, and Saved from navigation, public poem controls, sitemap, live admin queues, server actions, and obsolete submission/favourites APIs. Historical guestbook, tag/category and saved-reader database records remain untouched. Old URLs redirect to supported destinations; category URLs resolve to same-slug collections.
- `/poems` is a reading-focused archive. Search and advanced filters live at `/search` with reset, sorting, counts, Toronto-year filtering, and pagination.
- New/edit writing now uses an inline manuscript title and canvas, collapsible details, compact sticky actions, searchable font previews, visible common typography controls, grouped advanced tools, contextual table controls, and fullscreen focus mode. Existing structured content, local recovery, revisions/conflict detection, Unicode/RTL, collection selection, and safe rendering remain in place.
- Responsive rules and Playwright coverage include 320–3840px and desktop writing at 1366×768. Automated screenshots are configured for public/admin/editor views in CI; visual review for this exact revision remains pending isolated browser CI. No physical-device claim is made.
- Local verification: lint, typecheck, 132 unit tests, Prisma validation, optimized production build, dependency audit (0 high-severity vulnerabilities), shell syntax, and repository secret scan pass. Compose validation could not read `/opt/poems/config/app.env`; Docker API access is denied, so local browser/database migration and production deployment were not run. CI is the next isolated migration/browser/runtime gate.
- Production state is unchanged and unverified for this source revision. Deploy only after exact-revision GitHub Actions succeeds, using the documented owner-run `./scripts/release.sh` flow and its verified backup/migration checks.

## Current source checkpoint — 2027-01-02

Completed PWA icon and home-screen metadata for the public site: the web manifest and page metadata reference generated 192px/512px PNG icons and a 180px Apple touch icon derived from the local SVG mark, plus an editable application name and Apple capable/title tags. Added an icon regeneration script and E2E coverage for metadata, MIME types, and raster dimensions. Local lint, typecheck, 132 unit tests, production build, high-severity audit, shell syntax, and `git diff --check` pass for the icon batch; exact CI is pending. Production deployment remains owner-run.

CI `53256318883` passed the full browser, migration, Docker Compose, and production-image smoke workflow for the raster icon batch. Run `53257086886` verified the added Apple metadata output and found a Toronto-hour-boundary sensitivity in the existing analytics heatmap fixture; both assertions are corrected and queued for exact-revision CI.

The local unit suite also checks each generated raster icon’s PNG format and exact dimensions, so a missing or malformed asset fails without requiring the browser matrix.

## Current source checkpoint — 2027-01-02

Readers now have an authenticated no-store JSON account export for account metadata, currently public saved poems, and only explicitly linked consented analytics. It omits password/session/token secrets and unrelated visitors, and returns an explicit over-limit response rather than silently truncating. A separate public privacy-request form now enters an admin-only, audited access/correction/deletion review queue; the server requires identity review and verification before marking completion, and completed/declined requests are removed after 180 days. Account export and request browser tests include a duplicate-submission throttle check. An initial CI browser failure revealed the review status redirect reset to the default tab; this is corrected, and exact CI is pending.

## Current source checkpoint — 2027-01-02

Analytics traffic-source and engagement views now show equal-length previous-period comparisons when both periods remain inside the configured detail-retention window. Engagement CSV/XLSX/PDF export tables include retained-period comparisons for measured events, likes, and approved comments. Device/browser comparison is explicitly unavailable because historical session snapshots for those fields are not stored; the UI avoids comparing a visitor's current profile against old periods. Comparison views do not attribute archived aggregate totals to dimensions the archive does not retain. CI exposed and received fixes for a strict-mode source-table locator ambiguity and a case-sensitive CSV expectation; new exact-revision CI is pending. Local lint, typecheck, 129 unit tests, optimized Next build, repository secret scan, and diff check pass. No production deployment was attempted.

## Current source checkpoint — 2027-01-02

Source work adds verified reader email changes using a separate pending address and one-use hashed token; the new address is activated only after confirmation, which revokes reader sessions. SMTP-off fails closed. `76b4b0c` adds device, engagement and Toronto heatmap datasets to CSV/XLSX/PDF; `98662be`/`e876d66` add CI and release-preflight secret scanning. Recent commits add private book duplication (`454faf0`), Unicode-safe title bounds (`3450306`), accurate reader account documentation (`c2f35f9`), authenticated manuscript print preview (`65f4020`), preview screenshot coverage (`1f6fa0e`), admin accessibility fixes (`0ddb71a`), and transactionally persisted manuscript drag ordering (`473f48a`). `6501001` adds previous-period poem detail deltas for active time, completion estimates, likes, approved comments, and consented shares, with the share comparison withheld beyond configured detail retention. The current source batch adds an authenticated private inbox reply action through the existing TLS-verified SMTP sender and content-free success/failure audit records. It renders a reply form only when protected SMTP configuration validates, confirms send with the administrator, and rejects spam replies. It also adds optional private reader profile photos with an additive nullable unique filename field, signed-image checks, square optimization, authenticated no-store retrieval, and remove/account-delete cleanup. Current local source also adds 10-file, 32 MiB bounded media drag/drop and multi-upload with sequential server validation, retryable partial failures, and isolated browser coverage. Local checks pass (129 unit tests, lint, typecheck, optimized build, dependency audit, secret scan); the latest WebKit CI exposed a 390px two-column chart overflow and native drag test incompatibility. The comparison overflow is fixed with a narrow-screen stacked chart layout, and WebKit uses the keyboard/touch reorder action. CI then identified the separate 375px overflow as the “Homepage section order” select expanding its appearance editor. Appearance selects are now width-bounded and ellipsized, the mobile panel uses available width, and WebKit order coverage expects the button action’s actual base-route redirect. Exact CI is pending; production was not accessed or changed.

Updated: 2027-01-02 (America/Toronto)

## Latest source checkpoint

Source-only reader controls provide persisted warm-paper/night/site themes, bounded type size and line spacing, focused mode, and browser fullscreen. Appearance settings choose a backward-compatible database-backed homepage section order, and poem comparison uses mobile metric cards. The 390px CI screenshot was visually inspected at `/tmp/poems-ci-compare-fixed/chromium-poem-compare-390.png`; it shows the intended stacked metrics without clipping. CI exposed a stale viewport assertion, now reset to desktop before checking desktop table headers. Public privacy copy distinguishes SMTP-dependent verification/reset from optional configured Google reader sign-in. Local lint/typecheck, 118 unit tests, optimized build, audit, and placeholder-only Compose validation pass. Latest pushed source is `9b86ff6`; full CI `53236140833` is running. OAuth CI `53233710951` passed. No production data or runtime was touched. The owner-run deployment boundary remains in force.

The next local source batch adds axe-core WCAG 2.2 AA Playwright scans for the public home, poem and privacy views plus admin login, overview, analytics, appearance and writing studio using the isolated CI fixture. Lint, TypeScript, 118 unit tests, build and dependency audit pass locally. Accessibility browser results are pending CI; no production account or database is used.

## Active source-only goal checkpoint — 2027-01-01

- This goal covers source development only; production deployment is intentionally owner-run and is not a development blocker.
- Local writing-studio work adds bounded custom font-size entry, preset selection, selection-preserving increase/decrease, and reset; 107/107 unit tests, lint, typecheck, and optimized build pass. Browser regression is added and will be exercised by the next pushed CI run. No migration or production operation.
- Saved campaign source reports compare measured consented sessions with an adjacent equal-length retained-detail period; incomplete all-time/oversized comparisons are explicitly unavailable. Browser coverage uses a separate opted-in anonymous context to verify actual campaign attribution and current/prior counts. 108 unit tests pass locally; CI is pending.
- Public social links are now managed as part of branding settings, require safe HTTPS destinations, and render accessibly in the site footer. Legacy setting records default to empty links; 110 unit tests pass locally and the E2E flow covers save, public display, and removal. CI is pending.
- Visitor rows are now server-sorted on an allowlist with deterministic pagination; both desktop sortable headers and mobile controls use the same query and preserve filters. E2E covers country and browser sorting, and 111 unit tests pass locally. CI is pending.
- A source-only `/admin/analytics/poems/compare` page compares up to six selected works by retained and archived measured opens/time/completion and actual engagement, with normalized per-open values, accessible graphs, and a tabular view. 113 unit tests, lint, typecheck, and build pass locally; browser CI is pending.
- Appearance choices now include self-hosted Lora/Merriweather/Libre Baskerville/Playfair/Cormorant/EB reading faces and Inter/Roboto/Montserrat/Poppins interface faces; the live preview reflects both selections. Unit coverage expanded to 114 passing tests; lint, typecheck, optimized build, dependency audit and shell checks pass locally. Browser CI remains pending.
- Optional Google reader OAuth source now includes fixed HTTPS callback validation, HttpOnly one-time state, PKCE S256, bounded HTTPS provider calls, verified email checks, collision-safe non-linking, and an additive migration for Google subject/passwordless accounts. CI and full local validation are pending; Google client credentials are intentionally not configured or committed.
- CI run `53229524496` passed after the new custom editor size controls and corrected SVG selectors. Media/category regression coverage is also confirmed in CI `53226214106`; remaining recent-screen browser cases are tracked above.
- CI `53228523687` exposed one remaining test selector that targeted the first SVG chart globally; it now scopes to the source chart so campaign chart ordering cannot affect source assertions.
- Latest pushed revision: `245e11d` (`main`). CI `53233710951` is validating the optional OAuth migration and disabled-config E2E. The prior comparison, typography, and homepage optimization runs passed (`53232271400`, `53232540997`, `53232784882`). A homepage collection section and its fixture/browser assertion are local follow-up work. Production is unchanged.
- Earlier GeoLite source revision: `97f1794` (`main`); it adds package/status/explicit lookup gating and an inactive owner-managed update service. Its first CI run found strict-mode E2E selector ambiguities after the campaign chart; the corrections are included in current `6e8d223` and its fresh CI run is pending. Production is unchanged.
- Local geography preparation now has MaxMind City/ASN lookup support that refuses an unverified origin, status and stale-file reporting, read-only Compose mounts, and a restricted optional updater/timer. Analytics ingestion still does not call the lookup. Lint, typecheck, shell checks, and 105/105 unit tests pass locally; production Docker is not run.
- Optimized build, `npm audit --audit-level=high` (0 vulnerabilities), and Compose config validation pass; Compose was validated with `POEMS_APP_ENV_FILE=/dev/null` so no protected host environment file was read.
- New updater shell and systemd service/timer validation pass; no timer has been installed or enabled.
- Local campaign-chart follow-up passes lint, typecheck, 103 unit tests and optimized build; browser validation will run in the next GitHub Actions workflow. Saved campaign counts remain retention-bounded and consent-based.
- The campaign workflow now also captures a 390px screenshot and asserts no document overflow around the chart and saved campaign rows; this awaits Actions.
- Latest pushed revision: `f150262` (`main`); CI `53226214106` is running after two isolated E2E synchronization/selector corrections. Local follow-up adds 7-day and 30-day retention-rate charts from mature opt-in cohorts only; 103/103 unit tests and lint/typecheck pass, with the chart E2E and full CI pending. No production operations were performed.
- Geography remains disabled: this app has no authenticated per-project origin boundary on shared Tunnel ingress. IP/location values are not collected or inferred from request headers.
- CI `53222603624` isolated a test locator issue in the repeated watermark preview (six expected spans). The E2E assertion now targets the first sample. The focused local browser server timed out before `/api/healthz`; the corrected full CI run will provide the isolated browser/runtime check.
- Local working tree also updates content-protection documentation to describe color, size, spacing, live previews and consent-gated pseudonymous references accurately.

- Recent commits `125451d` (WebKit canceled-prefetch E2E correction, CI `53219149042` pass) and `f85bd9c` (visible/recent-activity active writing timer, CI `53219492811` pass) are verified.
- Local follow-up adds an accessible responsive donut chart for actual filtered device/source analytics, alongside existing chart and table views. Browser coverage includes keyboard operation and table disclosure. Local lint, typecheck, 99 unit tests, and optimized production build pass; CI is pending after push.
- No production operations were performed. Geography remains intentionally disabled because no authenticated trusted-proxy boundary or local geo database is configured.
- `3cf98d2` adds source/device donut charts based on separately aggregated filtered totals. CI identified two E2E issues: a duplicate live-readout selector and a synthetic user agent correctly yielding Unknown. `f3f2711` fixed panel scoping; `f8abb7e` accepts and displays the honest Unknown fallback.
- Phase 4 `f8abb7e` makes per-poem watermark previews live; CI `53221204989` passed browser matrix and image smoke. Earlier chart runs failed stale test assumptions later corrected.
- Current pushed tip `2ec0ee8` adds bounded global/per-poem watermark colour and font size with legacy defaults. CI `53222000072` reached the public renderer, which correctly emits validated hex colour, but its E2E regex expected RGB serialization. The assertion is corrected. Current local follow-up also adds independent repeat spacing and covers both previews and public output. Lint/typecheck/99 units/build pass locally; fresh CI pending.

- Current source tip: `7af67ca` on `main`. Full CI run `53221204989` passed the interactive per-poem watermark preview and source/device chart fixes across isolated migrations, browser engines, and production-image runtime smoke. Colour/size run `53222000072` reached browser assertions but failed only because the test expected RGB instead of the valid saved hex style. The new colour, size, repeat spacing, and corrected browser checks are in run `53222603624`.
- Current unpushed reader analytics identity work adds one nullable `AnalyticsVisitor.readerId` relation with delete cascade, an explicit same-origin reader action, consent-withdrawal unlinking, account-page disclosure/control, and admin-only linked profile display. No automatic identity link or location/IP collection is introduced. Local schema/lint/type/unit/build checks pass; migration and browser tests await CI after push.
- CI production-image smoke now checks Tiptap, PDFKit, Sharp, and JSZip resolution plus executes the safe rich-content parser inside the read-only runtime container; CI validation is pending.
- `9dce6ce` added accessible hide/show and reorder controls to the visitor analytics table; order and visibility persist locally and malformed/stale preferences are bounded. CI `53212293485` stopped at an old selector before exercising this control. The selector was corrected in `075244b`.
- `dfa243f` adds authenticated reader display-name self-service. CI `53211742021` exposed a shared database name persistence assumption; follow-up `df99a01` accepts the existing greeting and verifies a fresh update.
- CI `53211742021` found only a shared-fixture expectation: Firefox ran after Chromium had persisted the new display name. The test now accepts any existing greeting, then verifies its own update; rerun in CI.
- Poetry-card generator now refuses to export a truncated canvas and identifies the reason, with E2E coverage. Local lint/typecheck and 92 unit tests pass; latest CI will validate.
- Custom card templates now have a confirmation-protected removal control in addition to create/use. E2E covers removal; local checks pass and CI is pending.
- Release CI preflight uses the newest matching main CI run for the exact revision and fails closed on a newer in-progress/failing run. Three new unit cases pass; shell/lint/type/unit checks pass and CI is pending.
- CI `53212293485` stopped on the outdated visitor-column panel text selector; it did not reach the new reorder assertions. Selector corrected for the follow-up run.
- Local source work adds explicit optional reader-to-analytics linking with an additive nullable foreign key. A verified reader must accept analytics and click Link; sign-in alone never associates identity. The account page explains prior retained activity visibility; unlink removes the association, analytics withdrawal clears it, and reader deletion cascades linked analytics. Migration and browser test are pending CI.
- CI `53210292137` passed account deletion and nested-comment workflows across Chromium, Firefox, and WebKit, plus migration and production-image smoke. CI `53209947766` revealed only stale E2E assumptions about a previously published fixture and multiple retained synthetic comments; browser assertions were corrected without changing product behavior.
- Commit `7c786ee` adds archive-aware comparison for poem views, active-reading seconds, and completion estimates. CI `53210952773` is running migration, browser, and image checks.
- Local uncommitted Phase 7 work adds reader self-service display-name editing with same-origin and active verified-session enforcement. E2E includes invalid and successful updates; lint, typecheck, 91 unit tests, and production build pass. CI will run after commit.
- Continue source-only work; do not run production deployment. Owner will use the release script after this development goal is complete.

## Current source checkpoint — 2027-01-01

Latest pushed revision: `5ab83cf` (`main`). Public tag directory/detail routes and sitemap/navigation are pushed. CI `53205398691` is checking corrected taxonomy CRUD/browser selectors and the production-image runtime smoke. A follow-up reuses responsive poem-list styles and adds a 390px no-overflow/screenshot assertion; local lint, typecheck, 89 unit tests, and production build pass. Production remains untouched and owner-operated.

## Latest continuation note — 2027-01-01

Latest verified source checkpoint: `a2c9956` pushed to `main`; Actions `53193467981` succeeded across the full CI workflow. This is source-only work. The local next batch introduces structured tables to the writing studio; it has unit and export tests and awaits final local checks and a new CI run.

The source-only branch continues beyond the historical notes below. `a01101c` is the latest pushed commit at the beginning of this checkpoint; CI run `53163761893` passed all source/database/build/audit stages but its browser stage found a sticky mobile toolbar hit-target issue and shared-fixture concurrency. The current unpushed batch closes the toolbar before the phone-preview interaction and serializes browser projects in CI. It also adds browser-local saved poem links and a safe excerpt-only RSS feed. Local lint, typecheck, 53 unit tests, shell checks, audit, and production build have been run for the save-list batch; RSS and final combined checks are currently being verified. No production deployment or migration has been run.

Source tip now includes `84812c7` (saved poems and excerpt-only RSS). CI `53164832829` completed with successful migration/build/audit stages, but browser tests exposed a later editor-tool toggle and cross-browser shared-fixture concurrency. The latest unpushed source fixes both: the toolbar is opened before Find/Replace and browser projects are explicitly invoked sequentially in CI. A separate authenticated poetry-card studio is implemented locally with ten editable templates, bounded browser-local template saves, and client-side PNG/JPEG output. Unit tests validate template input; lint/typecheck/build/audit and current browser CI are being rerun. No production deployment has been attempted.

CI `53166221145` tested commit `c721a74`: isolated schema/build/audit and the sequential three-browser run passed except one ambiguous poetry-card test selector (both the chrome shell and page used that title). That selector is now narrowed to the page heading. Current local work adds appearance configuration persisted in the existing settings table, with server validation/audit, safe root theme variables, light/dark previews, constrained width/fonts, and system/light/dark default behavior. Unit and admin form round-trip checks are included; the changes remain unpushed until the complete local checks pass.

CI run `53166955638` is validating `d3963a1` with the appearance editor and strict selector fix. The next unpushed update also expands sitemap coverage to public content pages and visible collections, excludes a private draft fixture, and includes browser assertions. No schema changes were added for appearance; production stays unchanged.

The repository is at `e870e81a4e5502476464ae1f033e1e3fdbe4b841` before the current uncommitted chart batch. Latest feature CI `53073412669` passed after anonymous poem appreciation and its additive migration; docs-only CI `53073970307` also passed. Source-only work here does not inspect or change production.

Pushed source commits `19031f2` and `d762ea5` add the responsive, keyboard-focusable daily page-view trend chart/table alternative and searchable/paginated session filters. CI runs `53149619632` and `53150056205` passed with isolated PostgreSQL and Chromium/Firefox/WebKit tests.

Current local protection batch adds nullable poem-level overrides, audited save controls, inherit/custom UI, public renderer application, and tests. Local lint, typecheck, 37 unit tests, and Prisma validation pass. The additive migration still needs CI application/browser coverage. Source phases 3–10 remain substantially incomplete; see `OVERNIGHT_PROGRESS.md` for task statuses.

CI run `53150648759` exposed a stale random-poem test assertion that did not include the new synthetic public test poems. The assertion has been updated to admit those fixture slugs; current retry CI is required to verify the migration and override behavior end to end.

The editor follow-up now exposes all six heading levels, safe text-highlight colour selection, and a navigable document outline. Rich-renderer tests confirm semantic H6 and safe highlight output. Local lint/typecheck, 38 unit tests, and production build pass; E2E/CI is pending.

Session filtering is the active source batch: bounded reference/source/browser/device filtering and server pagination have been added, with an isolated browser assertion pending the next CI run.

No newly deployed production revision is claimed. Deployment is intentionally left to the owner.

## Current source checkpoint — owner-operated deployment boundary

Source work is continuing; the owner will handle production deployment separately. A local source batch adds `/admin/system/health` and `/admin/system/backups`, read-only runtime status records for scheduler heartbeat and verified encrypted DB snapshot metadata, and a `POEMS_RELEASE_REVISION` value. It does not expose host commands, keys, archives, or production data to the app. Local lint/typecheck, 65 unit tests, shell checks, audit, and build pass. Build tracing warnings for the two fixed host status paths have been removed. GitHub Actions still needs to verify this batch and the corrected book/mobile assertions. Production remains unchanged.

## Current source follow-up — admin search and mobile editor

The administrator header now has an authenticated global search palette for poems and collections, including keyboard invocation and bounded server-side results. Collection search accepts the palette target. Opening Find/Replace closes the compact mobile formatting toolbar; CI had shown the sticky toolbar intercepted the panel. Anonymous-route rejection and browser workflow checks were added. Local checks are in progress; production is unchanged.

## Current source follow-up — full revision export

The bounded private author archive now includes retained historical poem revisions as JSON and Markdown, with the saved administrator label, timestamp, and persisted SHA-256 revision checksum. It stops before reading over 501 revisions and enforces a combined 25 MiB source-text limit. Unit and E2E assertions cover revision preservation and authorization. Lint, typecheck, 65 unit tests, optimized build, shell syntax, dependency audit, and `git diff --check` pass locally. CI is pending; no production files or data were changed.

## Latest QA follow-up — responsive sampling

CI run `53175419885` reported mobile admin overflow immediately after `setViewportSize`; the captured 375px screenshot has the header controls within the viewport. The responsive E2E now waits two animation frames after each resize before measuring. Commit `b0895a2` added revision history to the bounded author archive. CI for the viewport correction and revision export is pending. Production remains unchanged.

## Current phase

Source work continues across Phases 3–10 and is not deployed. Pushed source tip is `5835eac`; CI `53186029386` passed non-browser steps and is running isolated browser tests. It includes bounded PNG/JPEG/WebP re-encoding, metadata removal, EXIF orientation, strict image-only draft assertions, and server-formatted approved-comment dates. Local uncommitted work adds interactive accessible analytics breakdown charts and browser coverage; lint/typecheck/73 unit tests pass, while the updated build and CI are pending. No production database or container was changed.

## Phase 3 source implemented

- Additive Prisma models/migration for pseudonymous analytics visitors, sessions, page views, scroll milestones, saved campaign links, and settings placeholder records. Generated SQL was compared with `prisma migrate diff` from the pre-Phase-3 schema and matched.
- Signed, purpose-separated opt-in/decline cookies derive from the existing TOTP encryption key. Visitor and session identifiers are HttpOnly and are not set until opt-in. Withdrawal immediately removes session/page/event details and leaves a redacted 24-hour visitor tombstone that rejects in-flight requests.
- Equal accept/decline controls, footer preference link, privacy text, and client event tracker. Tracking excludes `/admin` and `/api`, does not read form values, and sends internal path/title, browser/viewport details, UTM allowlist, referrer origin, approximate visible activity, and scroll milestones only after consent.
- Origin-checked, bounded-schema consent and event endpoints. Event submission rejects bots, requires valid signed consent, excludes signed-in administrators, verifies IDs, validates public poem visibility, and limits heartbeat frequency.
- Server-protected admin overview, visitor/session/page/poem/source/device/geography sections, visitor/session detail pages, Toronto date windows (including custom ranges and DST), aggregate CSV/XLSX/PDF exports with formula-injection neutralization and locally bundled Devanagari, Gurmukhi, and Urdu PDF fonts, and an admin-only live API/UI polling every 10 seconds. Campaign links can be saved by authenticated admins with same-origin protection and show consented session counts for the selected period.
- Visitor view has 50-row server pagination, pseudonymous reference search, country/device/browser filters, a recent-activity filter, and a phone card layout. Added a real weekday/hour session-start heatmap, measured new/returning browser-reference counts, and weekly 7/30-day return cohorts with maturity-specific denominators bounded to retained consented detail.
- Overview includes preceding-period comparisons plus measured average active session time, pages per session, new/returning browser references, a clearly labeled scroll-completion estimate, and top collection/source metrics derived from recorded page views and sessions.
- Existing scheduled worker marks sessions ended after 30 minutes idle and deletes detailed sessions/visitors older than 90 days. It is the same scheduler, not another service.
- Authenticated same-origin campaign creation stores an internal destination and allowlisted UTM parameters; the sources page lists saved links and counts matching consented sessions for the reporting period. Anonymous campaign writes are denied. Campaign names and public links are never accepted as raw HTML.
- Administrators can configure detailed retention from 7 to 365 days. Inputs are bounded server-side and updates are audit logged. The scheduler applies a changed policy on its next retention pass; increasing the period never restores data already deleted.
- The daily aggregate table keeps non-identifying Toronto-day totals for pages, poem views, completion milestones, active seconds, and traffic source sessions. Scheduler aggregation is transactionally paired with deletion and serialized with an advisory lock. CI-only expired-session fixtures check aggregation totals across repeated scheduler runs and confirm visitor/session detail removal.
- Tests for consent signature separation, tampering, paths, UA classification, UTM/source sanitization, report range boundaries/DST, CSV safety, Playwright consent-withdrawal/admin exclusion behavior, campaign-write authorization, and admin campaign save/reload behavior.
- Retention range/fallback/cutoff unit tests and browser checks for anonymous settings denial and authenticated setting persistence.

## Important limits and privacy boundary

- IP address, city, ISP, precise location, and personal identity are intentionally not collected. The application shares the Tunnel ingress Docker network; HTTP forwarded headers cannot be independently authenticated at the Next.js boundary with current setup. Do not infer a trusted original client from `CF-Ray`, `CF-IPCountry`, or arbitrary forwarded headers.
- Country-code fields exist in the additive schema for future trusted-proxy work but are not populated by current event ingestion. Geography view therefore reports no inferred location.
- Visitor table columns can be hidden, restored, and reordered with per-browser local preferences; no visitor data is stored in that preference. Automated report delivery remains unimplemented. CSV/XLSX/PDF aggregate exports are implemented, as are minimum activity session filters and session pagination. Weekly 7/30-day cohorts use only retained consented visitor/session history and do not restore deleted records. Retention is configurable from 7 to 365 days. Country filtering is present but has no results because location is intentionally not populated.
- Consented engagement signals include reading progress, observable protection events, and share actions. Poem likes and moderated-comment counts are reported separately because they do not require optional analytics consent; this is not a person-level identity join. Session/reader counts are approximate and depend on cookies. “Live” means recent heartbeat, not proof of present attention.
- Detailed histories default to 90 days and are removed according to the configured policy. Overview totals and top source/collection summaries include aggregates. CSV exports include archived page/source/poem totals, but aggregate rows do not preserve historical source medium/campaign or scroll-depth distributions; individual detail pages remain limited to retained detail.
- Commit `cf956c283652a76e4fd524d30501b2ff0a1b1ba6` passed GitHub Actions run `53066508163`: isolated migration, two scheduler passes, archive count/idempotency/deletion assertions, 9 Playwright scenarios across Chromium/Firefox/WebKit, Compose validation, and Docker image build. Production migration, backup, and deployment remain unverified.

## Workspace checks so far

- `npx prisma generate`: passed.
- `prisma validate`: passed with an isolated dummy URL (no DB connection made).
- Generated SQL compared with `prisma migrate diff` against the pre-change schema: matched.
- `npm run lint`: passed without errors.
- `npm run typecheck`: passed.
- `npm run test:unit`: 24 passed, 0 failed locally after aggregate-date tests were added.
- `npm run build`: passed and listed all analytics page/API routes.
- `npm audit --audit-level=high`: 0 vulnerabilities. Compose configuration passed in CI using the committed placeholder env file. The direct local Playwright run could not start because its PostgreSQL-backed web server was unavailable; GitHub Actions runs browser tests against isolated PostgreSQL. CI run `53066508163` passed the synthetic aggregate migration/worker check, repeat-run idempotency assertions, 9 browser scenarios across Chromium/Firefox/WebKit, Compose validation, and Docker image build. Aggregate XLSX/PDF export routes and download assertions are implemented locally; the latest isolated database/browser verification is pending. The weekly cohort workflow passed CI run `53069532290`. Read-only public checks returned HTTP 200 for the site and health endpoint; unauthenticated admin traffic was redirected to Cloudflare Access. Local Docker API access is permission-denied and `/opt/poems/current` is not readable in this session, so production runtime checks require the attended host deployment.

## Git and production

- Branch `main`, latest pushed revision: `2b9681236d5dcdc88b485637b67612d7269f629a`; current aggregate XLSX/PDF export implementation and download assertions are uncommitted and awaiting CI. Historical `Dockerfile`, CLI, and admin action work is preserved.
- Production path is `/opt/poems/current`. Use the existing `scripts/deploy.sh`; it backs up and verifies before migration. No interactive host Docker/sudo access is available in this session, so deployment needs the owner’s attended command after CI.

## Next actions

1. Continue the outstanding Phase 3 work: long-term aggregates, fuller cohort/retention and engagement analytics, additional filters, geographic data behind a trustworthy proxy boundary, interactive graphs, and richer reports.
2. From the clean project checkout, the owner must run `sudo ./scripts/deploy.sh` to create/verify the production backup, apply the additive migration, deploy, and run the script's post-deploy health and isolated restore checks.
3. Verify live consent withdrawal, analytics ingestion, admin pages, and scheduled cleanup after deployment; Phase 3 must remain marked incomplete until these checks and the remaining features are completed.


## 2027-01-01 overnight continuation

- Source commits `c701a72` (CI `53152444923`) and `579c9be` (CI `53152774981`) passed full three-browser CI. They include consented protection-event capture, an owner-controlled logging toggle, event reporting, a live watermark preview, per-poem overrides, and corrected editor assertions.
- Source commit `9087009` passed full CI `53153483729`, verifying the dual-metric trend, archived session counts, and recent protection-event report.
- Source tip `ea459f7` passed full CI `53153997391`, including find/replace across the browser matrix. The next uncommitted batch adds case conversion, superscript/subscript controls, and print-media protection assertions; local lint, typecheck, 45 unit tests, build, and audit pass, and a full CI run is pending.
- Source tip `be70078` includes block spacing and public reading controls. CI `53155806416` failed because Playwright `getByLabel("Title")` uses substring matching and still matched “Title case selection”; the test now requests an exact label. The local batch adds authenticated optimistic edit checks, atomic update guards, and a two-session browser regression, plus bounded renderer tests. Fresh CI is pending.
- Added protected `/api/admin/poems/[id]/edit-check` timestamp preflight and matching transactional `updateMany` guard for edits. A stale browser form is left intact with a clear reload/reconcile message, and the server remains the final atomic check. Two-session E2E was added; local lint/typecheck, 46 tests, build, audit, and whitespace checks pass.
- Added protected side-by-side revision comparison and explicit version restore. Restores retain publishing metadata and earlier revisions, add a new checksum-bearing revision, and reject a timestamp conflict. A cross-browser E2E workflow now exercises stale edits and revision restore; local checks pass and full CI is pending.
- CI `53156631860` confirmed stale-edit handling works but failed because its browser test used a broad `getByRole("alert")` that also matched Next’s route-announcer node. The assertion now targets `.edit-conflict-alert`. CI `53157007338` for the revision/restore commit is still running.
- Full CI `53157238728` passed on `50966e6`, covering block layout, reading controls, atomic edit conflicts, and revision compare/restore across Chromium, Firefox, and WebKit. A local Word DOCX exporter maps validated rich marks and safe block styles and has both valid-package unit tests and an authenticated route browser assertion; local lint/typecheck, 48 tests, build and audit pass, with full CI pending.
- `283135d` added the individual Word DOCX export. Full CI `53158120995` passed its cross-browser and production-image workflow. `100b098` added individual PDF export; local lint/typecheck/49 unit tests/build/audit pass and CI `53158495258` is pending. The next uncommitted editor change adds a mobile formatting-tools disclosure and 390px open/closed E2E assertions.
- `100b098` added individual PDF export; local lint/typecheck/49 unit tests/build/audit pass. CI `53158495258` is pending. The next uncommitted editor change adds a mobile formatting-tools disclosure and 390px open/closed E2E assertions.
- CI `53154773018` failed because the new “Title case” button made the existing exact “Title” form locator ambiguous; renamed the button’s accessible label to “Title case selection”. The pushed follow-up containing that correction and reading-control coverage is being checked in CI `53155160935`.
- CI `53154773018`, `53155160935`, and `53155246635` exposed the title-field locator ambiguity; `53155246635` also exposed WebKit floating-point line-height formatting (`50.400002px`) and a same-origin Next RSC cancellation reported as a failed application request. The locator is corrected; reading E2E checks the exact CSS custom property, and the browser harness ignores only same-origin RSC `NS_BASE_STREAM_CLOSED` cancellations. Bounded editor line-spacing/indentation is in the current local batch.
- CI `53155806416` showed the title locator still needed `{ exact: true }`, despite the UI’s distinct accessible name; all title field locators now request exact matching.

- Added mature 7-day and 30-day consented return cohorts (commit `2b9681236d5dcdc88b485637b67612d7269f629a`; CI run `53069532290` passed).
- Added aggregated CSV, XLSX and PDF analytics report routes and report links. XLSX formula-like strings are emitted as safe inline text. CI run `53070528845` passed.
- Added the first configurable content-protection policy page and persisted, audited setting, with public poem rendering scoped to that policy. Local lint/typecheck/build/unit checks passed (30 tests); this batch is not yet committed or production verified.
- Remaining priorities: trusted ingress boundary for client IP/location (currently not trusted/enabled), detailed visitor/session pages and verified geographic data, remaining reader/engagement/media/publishing features, broader test and release automation. Production deployment was not attempted.

- Additional overnight source work: administrator-configurable, audited protection settings scoped to public poems; Unicode-aware editor word/character/stanza/read-time counts; retained visitor totals now include all retained sessions rather than only the latest 50. No production deployment was attempted.
- CI verified the configurable protection round-trip across all 3 browser engines (run `53071675262`) and Unicode writing statistics/visitor summaries plus all existing E2E checks (run `53071892701`).
- Added admin-only individual plain-text, Markdown and JSON poem exports (including structured rich document JSON) with no-store responses and content checksums. Local tests pass; CI browser verification is pending.
- Added anonymous poem appreciation/unlike (one-way per-browser digest, no analytics association) and an additive `PoemLike` migration. CI database/browser checks are pending; production migration has not run.
- Local validation after the additive PoemLike schema and API work: Prisma schema valid, production build passed, shell syntax passed, 34 unit tests passed, dependency audit reported zero high-or-higher advisories, Compose template validated. Browser/DB migration CI is pending.
- Authenticated author export centre passed CI run `53072848861` (including private/no-store and Unicode/JSON browser assertions). Anonymous appreciation migration and browser/CSRF tests passed their CI E2E and migration steps in run `53073412669`; the final Docker image step was still running at last check.
- CI run `53073412669` completed successfully, including Prisma migration deployment to isolated PostgreSQL, lint, typecheck, shell/unit tests, dependency audit, production build, Chromium/Firefox/WebKit browser tests, Compose validation and Docker image build. Latest tested commit at that run: `6ef0f42`.

## 2027-01-01 source continuation

- `283135d` added author-only Word DOCX export; complete CI `53158120995` passed.
- `100b098` added individual multilingual PDF export; CI `53158495258` is pending.
- `31da24b` added a responsive mobile toolbar disclosure; CI is pending. The current local batch also adds structured desktop/phone, light/dark live preview and seven-day per-tab recovery with an E2E restore path. Local lint/typecheck/build and 51 unit tests pass; full CI is pending.
- Production deployment remains a separate owner operation; these source changes have not been applied to production.
- CI `53158495258` and browser reruns `53158835813`/`53159218685` found a real PDFKit font-subset `RangeError` and fixed mobile navigation covering editor controls. The source fix bundles licensed TTF files, switches font by Unicode script run, copies fonts into the runtime image, and reserves bottom safe-area space. Local lint/typecheck/51 unit tests/build/audit pass; repeat CI is pending.


## 2027-01-01 continued source-only work

- Source tip before this batch was `d4d3a23`; CI `53160660628` passed lint/typecheck, Prisma migration, unit tests, build and audit, then exposed an editor E2E assumption: mobile formatting tools intentionally collapse after mount/reload. The E2E flow now explicitly opens them again.
- Added pending-by-default public comments, same-origin/size/field validation, browser-token rate limiting without stored IP or email, approved-only public rendering, and audited admin moderation. The migration is additive. Prisma format/validate/generate, lint, typecheck, all 51 unit tests, production build and audit pass locally. Full cross-browser/database CI is pending.
- Production remains untouched by this source assignment. Deployment and migration are for the owner’s later release operation.

- Continued Phase 3: successful poem shares are recorded only through the existing consent-checked analytics route, while likes and moderated comments are shown as separate non-analytics-consent engagement counts. The analytics E2E covers an accepted visitor share.

- Phase 8 source continuation: added `/api/admin/exports/archive`, a bounded owner-only ZIP containing current structured JSON/Markdown records and an integrity manifest. It deliberately omits revision history and media; unit/browser verification is pending.

- CI `53161748061` passed lint, typecheck, 51 unit tests, isolated migration, build, and audit. E2E exposed test-only issues: reduced-motion/smooth-scroll flakiness in the mobile preview, direct expansion of the chart table details, and two `role=status` elements in comment tests. Locally corrected those assertions and added a full author ZIP export.
- Latest source work adds the full current-writing ZIP export with 500-record/25 MiB bounds and Unicode/rich JSON unit coverage; share analytics and comments counts are separated accurately by consent behavior. Local lint/typecheck/build/52 unit tests/audit pass; cross-browser CI pending.

- The new archive batch passes local build, typecheck, lint, audit and 52 unit tests. CI currently needs to rerun the corrected cross-browser tests; the current source branch includes the corrections but is not yet CI-verified.

- Phase 7: added moderated guestbook entries with `PUBLIC` or `PRIVATE` visibility. Private entries are never queried on the public route; both remain pending until admin approval. The admin moderation actions are audited without storing entry text in audit records. The new migration is additive and full CI is pending.

- CI `53162685122` passed all non-browser checks and failed only browser checks: 320px overflow test left the mobile nav open; phone-preview click did not scroll the actual button into view. Both test flows have been corrected.
- Guestbook source now has public/private visibility, moderation UI, a public page that only queries approved public entries, one-minute separate guestbook throttling, and cross-browser E2E coverage for private/public approval. Local lint/typecheck/build/audit/52 unit tests pass.

- Phase 9: added a single `scripts/release.sh` entry point. It checks clean/current `main`, verifies a completed successful GitHub Actions run for the exact commit, checks disk headroom and local source tests, then delegates to the established encrypted-backup/migration/health/isolated-restore deploy script via sudo. This assignment has not run it.

- Phase 7: added browser-local saved poem links with no server-side identity or reading-history collection. The list stores only public slugs, titles, and saved timestamps; a reader can remove entries from `/saved`. Unit and Playwright coverage added.


## Current source checkpoint (2027-01-01)

Private messages are stored in an additive database model. Public submissions are same-origin, byte-bounded and throttled using a purpose-specific browser token digest. Admins can search/page and set read, unread, archived or spam state. Optional reader accounts now support hashed credentials, verified sign-in, private favourites, reset, session revocation, and user-requested deletion. New account registration and recovery depend on protected SMTP configuration and remain unavailable by default. CI `53208224061` is checking the reader migration and cross-browser flow. Production is unchanged and must be deployed only by the owner.


## Operations source additions

The in-progress source adds `/admin/system/health` and `/admin/system/backups`. They report only application-visible DB and worker facts plus a sanitized backup verification record. Compose shares `/opt/poems/run` with the app mounted read-only; the scheduler writes its heartbeat, and the host backup unit publishes metadata without exposing keys or archives. `deploy.sh` preserves the prior project unit before refreshing it. Actual host status remains unverified until the owner runs the release. The current source adds encrypted media snapshots and isolated media restore checks; this has not been applied to production.

- Latest local source checkpoint (2027-01-01): fixed the mobile toolbar E2E sequence so paragraph controls are reopened before use, corrected the author-archive E2E to verify the fixture's current source (revision preservation is unit-tested separately), and compacted the admin role label on narrow phones without hiding it from assistive technology. Lint, TypeScript, 65 unit tests, and production build pass locally. A prior Actions run is still being observed; the new batch awaits push/CI. Production is not touched.
- Analytics continuation: device, traffic-source, and poem sections now add accessible horizontal SVG breakdowns based on the actual filtered database result rows, with a text summary and detailed table retained. A Playwright check asserts the source chart is exposed as an accessible image. Local lint/typecheck, 65 unit tests, and build pass; cross-browser Actions pending.
- CI follow-up: run `53176620661` passed the mobile header and archive fixture corrections, then identified an editor test expectation mismatch for the text selected before superscript/subscript. Assertions now match the actual replaced selection. Local lint and typecheck pass; next CI run pending.
- Protection continuation: poem-specific overrides can now tune watermark text, opacity, rotation, and copy-warning text with server-side bounds. The edit screen previews the effective watermark; public output uses the resolved settings. Unit and Chromium E2E coverage added. Local lint, typecheck, and 65 unit tests pass; Actions pending.
- Final editor regression follow-up: after the 2027-01-01 cross-browser job proved the selected text belonged to the last stanza, the E2E now explicitly clicks the last verse and places the caret before heading/inline formatting. New CI will validate it. Per-poem protection override source is also extended locally; tests pass outside the browser run.
- Deployment-source hardening: `scripts/deploy.sh` now requires curl before mutation, polls public `/api/healthz` after internal service health, rolls the app back if public HTTPS does not recover, and asserts the backup timer is enabled and active. Only shell syntax is tested locally; owner-run deployment remains intentionally unperformed.
- Protection E2E selector now targets the specific copy-warning notification rather than matching multiple status regions.


## Latest source-only checkpoint — 2027-01-01

- Commit `1e0362c` added the private-by-default media library and encrypted media snapshots. GitHub Actions `53180586179` passed migration, lint, typecheck, unit tests, audit, production build and the media upload browser test; it failed at an editor E2E step that expected an already-collapsed mobile toolbar to be open.
- Follow-up source adds structured media image nodes to the Tiptap editor, alt/caption rendering with internal-path validation, publish/schedule/revision checks for public media, a guard against privatizing referenced public/scheduled media, and an updated editor E2E state sequence. Local lint, typecheck and 68 unit tests pass; this follow-up awaits full Actions validation.
- Production remains unchanged. This session is source development only; the owner will perform the later deployment.

- Phase 3 source follow-up paginates visitor session history and merges archived page/session counts into comparison periods. It suppresses unique-browser comparisons when the previous period crosses detail-retention boundaries. Unit coverage is added; local lint/typecheck/unit/build checks pass (70 unit tests); browser CI is pending.


### Source checkpoint — media, editor E2E, and release restore validation (2027-01-01)

- CI `53181778273` isolated two E2E issues: the media test left the required slug blank, so HTML validation kept it on `/admin/poems/new` (the broad URL assertion accepted the reserved route); the writer outline click was intercepted by the expanded sticky mobile formatting group. The test now supplies a unique valid slug, follows the saved draft’s actual Edit link, asserts the edit page and publish control, and collapses formatting tools before opening the outline.
- Owner-run release source now verifies both fresh encrypted database and media snapshots using isolated restore targets before reporting success. The media restore check uses a temporary directory below the restricted backup tree and removes it after validation; no production deployment was run. `BACKUP.md` and `DEPLOYMENT.md` describe this behavior.
- Local `npm run test:shell` and `git diff --check` pass. Full cross-browser CI is pending after push.


### CI follow-up — test isolation and editor navigation (2027-01-01)

- CI `53182229718` confirmed the prior writer assertion was a duplicate-row strict-mode issue; the media test still ran the pre-slug-fix commit. The new run for `dae4285` contains the slug correction and route assertions.
- The analytics-profile browser test was redirected back to the administrator sign-in page before its visitor link assertion. It now explicitly asserts successful login before continuing, so future CI reports the actual auth failure boundary rather than a misleading missing-profile assertion. A protection-event test now selects the first of multiple legitimate matching recorded rows.


### Media library management checkpoint — 2027-01-01

- Added server-paginated media library (24 per page), bounded search over filenames/alt text/captions, public/private access filters, library-wide storage totals, and SQL-derived usage counts for current poem JSON and saved revisions. The editor remains capped to a recent asset selection to keep its writing page payload bounded.
- Added a browser assertion for the known media reference after draft creation. `npm run lint`, `npm run typecheck`, and all 70 unit tests pass locally. Full E2E CI is pending. Safe deletion is still intentionally absent; source must coordinate database references and persistent file cleanup before offering it.


### Safe media lifecycle checkpoint — 2027-01-01

- Added audited, confirmed permanent deletion for unreferenced media. The server locks the asset, checks current poem JSON and every retained revision, and removes the database record only when no version refers to it; source file cleanup follows the transaction and exposes a sanitized pending-cleanup notice on filesystem failure.
- Editor create/update and revision restore now lock every referenced media record even for drafts, coordinating reference creation with deletion. The UI hides deletion while usage counts are nonzero, while the server independently rechecks references. Cross-browser E2E covers blocked referenced deletion state and an unused-image confirmation/deletion path.
- Local lint, typecheck, 70 unit tests, shell syntax, audit and production build are being rerun; the E2E portion depends on isolated CI PostgreSQL.


### Cross-browser hydration diagnosis — 2027-01-01

- CI `53182924567` showed two React #418 hydration errors specifically on the saved-campaign section. Root cause: a client component formatted a serialized `Date` with `Intl.DateTimeFormat` independently in Node and browser ICU, producing different HTML. Campaign dates are now formatted once on the server and passed as display strings. The analytics visitor-profile E2E now selects visible links instead of the first desktop/mobile duplicate.
- Media assets now expose reference counts and a server-guarded permanent delete for assets absent from all current poem documents and saved revisions. Editor save/restore locks coordinate with deletion; local lint/typecheck/70 unit/shell/audit/build pass. Cross-browser CI pending.

- Media cleanup now includes book entry snapshots. New book projects and added book entries lock their source image references, and media deletion/private-access checks include book snapshots. A saved campaign display date is server-formatted before reaching its client component to avoid Node/browser ICU hydration differences.


### Rich image-only draft validation fix — 2027-01-01

- CI `53183396593` showed the new media image could be inserted, but an image-only draft stayed on the new-writing form because the legacy plain-text `content` field was still schema-required before rich JSON normalization. Validation now permits an empty companion text field only when structured JSON is present; the sanitized rich document must still produce nonempty normalized content. The media browser flow exercises this path.
- Campaign date hydration and visible visitor-link selectors are in commit `0de77a0`, whose cross-browser run is pending. Local source checks are being rerun for this follow-up.


## Latest source-only checkpoint

The mobile advanced-format sheet had a z-index inversion: its toolbar parent was below the sticky toggle, so the toggle overlapped sheet controls. Raised the open toolbar stacking layer and added an in-sheet close control for touch and keyboard users. Cross-browser and visual retest are pending.

The latest pushed source tip before the current local checkpoint is `8d768fb`. CI `53186928553` isolated two browser findings: the media test matched both the page title and preview title, and React 19 hydration mismatch originated from an SVG `<title>` in the analytics breakdown chart. The media assertion now scopes to H1; the chart relies on its SVG group/bar accessible labels rather than nested SVG title. Local pending campaign reporting summarizes retained consented session count, page views, and active duration; archived campaign detail is not reconstructed. No production deployment was performed.

CI `53188004321` passed the analytics source-page/browser flow after removing the React 19 SVG `<title>` mismatch. A remaining E2E media heading ambiguity is now scoped to the expected “Edit writing” H1. Campaign reporting aggregates only matched saved campaign keys to keep low-volume campaigns visible. The next source batch adds bounded paragraph spacing in the editor, sanitized rich renderer, and document exports; validation pending.

The writing editor now has safe block-level paragraph spacing controls with author DOCX/PDF and public-renderer preservation (commit `5a79908`, local 73/73 unit tests; CI pending). A subsequent local source batch adds constrained `auto/ltr/rtl` block direction, same safety boundaries, and multilingual export handling; browser and CI verification are pending.

## Latest source-only continuation — 2027-01-01

- Source-only work remains the active goal; production deployment is owner-run and has not been attempted.
- Commit `68e6e33` expanded the image runtime smoke check to resolve export, editor, and image modules and execute the sanitized rich renderer inside the read-only container. GitHub Actions run `53215268947` was in progress at the last check.
- Current local batch adds adjacent equal-duration previous-period totals to aggregate page, poem, and source reports, merging retained detail with archived totals. Country comparison is explicitly unavailable because country-level history is not retained. The report E2E asserts exported comparison rows; local lint/typecheck and all 97 unit tests pass. Browser and production-image CI validation is pending.
- A separate additive migration and worker update now records sanitized successful/failing scheduler task history, prunes it at 90 days, and exposes the latest 20 rows on the read-only System health page. Its browser assertion and CI migration/runtime validation are in progress; no production migration has been run.
- Public search now uses parameterized PostgreSQL full-text matching with a GIN expression index instead of scanning title, excerpt, and complete poem text using multiple substring filters. Every query enforces published/public visibility and selects only public result fields; browser coverage includes a private-draft exclusion check. Cross-browser CI is pending.
- The first FTS index migration attempt failed in CI because PostgreSQL marks `concat_ws` non-immutable for index expressions. The indexed and queried tsvector now uses explicit `COALESCE` and concatenation instead. The isolated migration and full browser pipeline need a fresh CI run; production has not been touched.
- Custom poetry-card templates now persist to a shared, bounded site setting instead of one browser’s local storage. Authenticated same-origin APIs validate every field, serialize concurrent writes, audit create/delete operations, and cap the collection. The card component handles reload, save, and deletion; E2E checks anonymous denial, cross-origin rejection, invalid CSS-like color input, and the full saved-template workflow.

The local follow-up adds a small measured top-10 bar visualization to aggregate PDF reports, plus explicit block RTL/LTR direction in the editor and multilingual exports. Unit tests pass; the report/browser CI validation is pending.

CI `53188829900` confirmed paragraph-spacing rendering but exposed a browser assertion mismatch due the CSS engine serializing it as `margin-block: 12px 24px`. The assertion now checks computed CSS. It also found a media test alert selector matching Next’s route-announcer; that check now scopes to `.form-error`. Both are assertion-only fixes, pending rerun.

The editor typeface list now includes local Inter, Roboto, Lora, Merriweather, Playfair Display, Cormorant Garamond, EB Garamond, Libre Baskerville, Montserrat, Poppins, Dancing Script, Caveat, and Great Vibes font assets in addition to bundled Noto script fonts and native system families. Browser persistence checks are pending.


## Session watermark source checkpoint — 2027-01-01

Added optional session-reference watermarks for consented readers. The feature is off by default, can be overridden per poem, is backed by a no-store endpoint that validates signed consent and active session ownership, and clears from the current view when the reader withdraws consent. No analytics DB migration was needed. Local lint, typecheck, 98 unit tests, shell checks, dependency audit, and optimized build pass. Browser flow coverage is added and awaits GitHub Actions. Production remains unchanged; owner will deploy separately.
Media library source now adds Unicode-safe folders, an indexed folder filter, and transformed-copy folder inheritance; the additive migration is `20270102080000_media_asset_folders`. This source batch has unit and browser coverage in progress and is not production-applied.
## UI/UX release gate — 2027-01-02

CI `53271913395` passed all non-browser checks and verified the mobile toolbar no longer blocks its toggle. It uncovered a hidden table insertion control and one flaky pointer-drag assertion. Insertion is now a normal Insert tool, contextual controls remain for an existing table, and cross-browser E2E uses the accessible reorder control. Exact-revision CI is pending; production remains unchanged.
