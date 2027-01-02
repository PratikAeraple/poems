# Changelog

## Unreleased — 2027-01-02 (UI and feature cleanup)

- Reshape new/edit writing around an inline manuscript canvas and compact sticky actions, with searchable font previews, grouped advanced formatting, selection preservation, contextual table controls, and fullscreen focus mode.
- Move poem search and advanced filters to `/search`; keep `/poems` as a clean reading archive.
- Merge legacy categories into Collections through an additive, collision-safe data migration that preserves historical category/link rows; redirect old category URLs to matching collections.
- Remove Tags, Guestbook, and Saved from public/admin navigation, sitemap, controls, server actions, and submission APIs while retaining historical database records.
- Add a guarded migration regression fixture and responsive browser coverage through 3840px.

## Unreleased — 2027-01-02

- Complete PWA icon metadata with local 192px/512px install icons and a 180px Apple touch icon, a reproducible generation script, and browser regression coverage.
- Add Apple home-screen capability and editable application-name metadata for the installable site.
- Check PWA raster icon formats and dimensions in the local unit test suite.
- Let a signed-in reader with a local password change it after verifying the current credential; revoke all sessions and guard against stale login session creation after concurrent password or email changes. Hide the local-password form for Google-only accounts. Add browser coverage for denial, validation, revocation, and reauthentication.
- Fix another strict-mode browser test ambiguity by targeting the appearance save notice rather than an empty live-status element.
- Add editable manuscript preface, acknowledgements, and copyright-page notice to saved book projects, preserving them through duplication, private preview, and text, Markdown, EPUB, DOCX, and PDF exports via an additive migration.
- Correct the administrator branding browser test to uniquely target its save notice when a separate live-status region is also present.
- Add per-administrator opt-in email notices through protected SMTP, with generic content-free delivery, server-side configuration gating, bounded background retries, and an additive notification migration.
- Add private access/correction/deletion request intake and an audited administrator review queue; require identity verification before completion and expire closed request records after 180 days.
- Add a bounded, authenticated reader JSON export for account metadata, currently public saved poems, and explicitly linked consented analytics; exclude authentication secrets and refuse oversized exports instead of truncating.
- Add retained-window previous-period comparisons to traffic-source and engagement analytics, including aggregate engagement exports; comparisons outside configured detail retention are unavailable, and device/browser comparisons are withheld because historical session snapshots are not stored.
- Add verified reader email changes with an additive schema update; the new address is activated only after one-use confirmation and all reader sessions are revoked. SMTP-off requests fail closed.
- Fix configurable-homepage browser coverage and WCAG issues in reading controls, admin navigation labels, and poem tag links.
- Add a sample-qualified historical reading-window note to analytics heatmaps, using observed active session time and avoiding unsupported recommendations for sparse periods.
- Extend aggregate analytics reports with device, consented engagement, and Toronto activity heatmap datasets in CSV, XLSX, and PDF formats.
- Add a high-confidence tracked-file secret scan to CI and owner release preflight, with tests confirming placeholders pass, detected values stay out of output, and real environment files cannot be tracked.
- Fix three isolated-browser regressions: use a schema-valid 12-character analytics visitor reference, navigate back to the authenticated account after consenting before testing account linking, and target the editor's visible “Apply format” label.
- Make the release scanner ignore symlinks without following them outside the repository; extend the isolated scanner test suite to four cases.
- Make the heatmap browser assertion account for other measured CI sessions in the same Toronto hour/day cell, and scope the reader-profile status assertion to its section.
- Add a safe “Duplicate project” action for private book manuscripts, preserving snapshot contents and chapter order with source locking, media-reference checks, and audit attribution.
- Bound copied manuscript titles to the database limit without splitting Unicode characters.
- Correct the reader-account capability summary to distinguish implemented self-service deletion from SMTP-dependent email delivery.
- Add an authenticated book-project print preview that renders saved snapshot content and respects manuscript trim and poem page-break settings.
- Improve administrator notification summary labeling and avatar text contrast after the WCAG browser scan identified both issues.
- Add audited drag-and-drop ordering for poem snapshots within manuscript chapters while retaining keyboard-accessible move controls.

## Unreleased — 2027-01-01

- Added reader-local warm paper and night themes, persisted reading size and line spacing, and distraction-free/fullscreen reading controls with accessible touch targets. Automated cross-browser coverage checks theme rendering, preference restoration, and focus-mode exit.
- Added a backward-compatible, database-backed homepage section-order preference with three curated orders and public render assertions. Poem comparison now uses stacked metric cards on phone widths rather than forcing a wide ten-column table across the page.
- Clarified the public privacy notice to distinguish SMTP-dependent verification/reset from optional Google reader sign-in, which appears only with owner-managed OAuth configuration.
- Added axe-core WCAG 2.2 AA browser scans for public reading and authenticated administration in the isolated Playwright environment.

- Website identity settings now include up to eight validated HTTPS social links, rendered in an accessible footer navigation with safe new-tab attributes; existing branding records default to no social links.
- Added an admin poem-comparison view for selected poems with actual retained and archived opens, active reading totals, measured engagement, normalized per-open figures, and accessible charts/tables.
- Expanded appearance settings with self-hosted literary reading and interface font choices and accurate live theme previews.
- Reduced homepage query payload to recent public metadata while retaining an accurate database count of all published pieces.
- Added optional Google reader OAuth with state and PKCE protections, verified-email-only account creation, and no automatic email-based linking.
- Added a homepage section for up to three actual visible collections with published-piece counts.
- Visitor analytics now has allowlisted server-side sort keys with stable pagination, preserved filters and sort order, sortable desktop headers, and touch-friendly sort links for mobile visitor cards.
- The writing studio now supports custom bounded font sizes, preset application, selection-preserving one-point increase/decrease, and reset-to-default controls; invalid and out-of-range values are rejected.
- Saved campaign reports now compare retained consented sessions with the immediately preceding equal-length period where the selected date range allows a complete detailed comparison. All-time or oversized periods state that comparison is unavailable; archived source-only aggregates are not misrepresented as campaign detail.
- Device and traffic-source analytics now offer an accessible responsive donut share view with keyboard interaction and a table alternative, using only selected-period measured consented records.
- Per-poem watermark settings now update their author-facing preview as text, opacity, angle, enabled, and repeated controls change.
- Watermark appearance now includes validated colour and font-size settings globally and per poem, with backward-compatible defaults and matching public rendering.
- The editor status bar now shows active writing time for the current session, pausing while hidden or idle; no detailed writing-time history is stored.
- Optional per-poem author/session watermark references are consent-gated, server-validated, cache-disabled, and cleared immediately when consent is withdrawn. The feature defaults off.
- WebKit E2E request diagnostics distinguish canceled same-origin admin route prefetch from document navigation failures, without suppressing direct navigation errors.
- Analytics report exports now include equal-duration previous-period totals for pages, poems, and traffic sources using retained records and archived aggregate totals. Country history comparison is called out as unavailable because that dimension is not retained.
- Production-image runtime smoke now resolves editor, image, and export modules and runs a sanitized rich-content parsing check inside the read-only image.
- System health records recent scheduler task outcomes with sanitized error classes and bounded 90-day retention.
- Public poem search uses a parameterized PostgreSQL full-text query backed by an additive GIN index while preserving public-only filtering.
- Poetry-card custom templates persist in an audited shared library with field validation and CSRF checks.

- Added accessible hide/show and reorder controls for analytics visitor table columns, with browser-local persistence and safe fallback when stored preferences are malformed or new columns are added.
- Added reader self-service display-name editing under the verified account session and same-origin request checks.
- Added archive-aware previous-period comparisons for preserved poem-view and reading-engagement aggregates; unique visitor comparisons remain withheld when detailed retention makes them incomplete.
- Prevented poetry-card exports from silently omitting lines when the selected writing exceeds the current canvas layout; the interface now explains the overflow and disables PNG/JPEG export until the selection fits.
- Added a confirmation-protected removal flow for saved custom poetry-card templates in the current browser.
- Hardened release CI gating to use the newest exact-revision run of the project's `CI` workflow, so a prior passing run cannot mask a newer in-progress or failed attempt.
- Added an explicit optional reader-account link for consented browser analytics. Login alone never links browsing; readers can link/unlink in account settings, and withdrawal or account deletion removes linked detail. Admin profiles show identity only after the reader's explicit action.
- Expanded isolated production-image smoke coverage to resolve rich editor/export runtime modules and execute the allowlisted rich-content parser inside the read-only container.

## 2027-01-01

- Added a regression that rejects an orphaned pending comment reply if its parent is no longer approved. The test uses isolated browser throttle state while leaving the anti-abuse policy unchanged (`17e2958`).
- Expanded analytics period comparisons with archived-aware poem views, active reading time, and completion estimates. Added synthetic isolated daily-archive coverage for the previous-period completion calculation; full cross-browser CI is pending.
- Corrected browser regression selectors for previously published synthetic poems and multiple retained comment fixtures; no public random-selection behavior change was needed. CI `53210292137` passed the orphaned-reply test across all three engines and the production-image smoke.
- Added reader self-service display-name editing with same-origin and verified-session checks, strict input bounds, and browser coverage for denied and successful updates. Cross-browser CI is pending.

## Unreleased — source-only continuation
- Added optional, isolated reader account authentication, private saved-poem lists, email verification and password-reset flows that fail closed until SMTP is configured, account deletion, session revocation, and scheduler cleanup. Added reader-account browser regression coverage and an additive Prisma migration. Validation/CI pending.
- Added one-level moderated public comment replies with an additive self-relation migration. Replies remain pending until approval, and approval verifies that the parent is still approved.

## Unreleased — source-only continuation
- Added public tag directory and paginated tag detail pages, linked from site navigation and sitemap only when public published work is assigned. The tag list uses the responsive poem layout and is included in a 390px screenshot/overflow browser check.
- Added CI-only production-image runtime smoke coverage against `poems_test`: read-only container, database-backed health check, public route, Prisma/admin CLI module loading, scheduler execution, and temporary media write validation. It publishes no container ports and is pending Actions verification. Taxonomy browser CI exposed and corrected ambiguous test selectors; app migration/build stages passed.
- Added normalized categories and tags with an additive PostgreSQL migration, audited administrator management, visibility controls, poem assignment in create/edit workflows, public library filtering, category pages, and sitemap entries. CI coverage exercises migration, browser CRUD, assignment, public filtering, and hidden-category access. Follow-up local changes also add audited category/tag editing and slug updates.
- GitHub Actions run `53203039167` passed commit `1a53aad`, including the nullable Tiptap link-title regression fix and dashboard widget customization.


## Source development — 2027-01-01

- The public poetry library now has server-side search, collection/language/writing-type/Toronto-year filters, stable sorting, and bounded pagination using only published public records. Browser assertions cover filtering and private fixture exclusion.
- Tightened the Tiptap publishing E2E check after CI revealed that a broad URL regex accepted the editor's `?error=invalid` route as a successful save; the test now validates the document against the server parser and requires a real poem detail identifier.
- CI identified Tiptap's default nullable link `title` attribute as the exact rejected field. The safe rich-content parser now permits null or bounded plain-text titles and renders them through React escaping; regression coverage is added. Dashboard widgets support per-admin local hide/reorder/reset preferences.
- Added an administrator media library with private-by-default uploads, signature validation, audited access metadata, encrypted media backup retention, and isolated restore validation.
- Added database media metadata totals to system health and tightened the mobile editor browser test around fixed navigation.

# Phase 3 — Consent-first analytics foundation (2026-12-31)
- Added additive PostgreSQL analytics visitor/session/page/event schema and signed, opt-in-only consent identifiers. Decline/withdraw removes associated detailed records; admin and API routes are excluded.
- Added first-party page, visible active-time, scroll milestone, device summary, referrer-domain and UTM collection endpoints with origin checks, payload validation, bot filtering and heartbeat throttling.
- Added admin-only analytics overview, visitor/session details, page/poem/source/device/geography views, custom Toronto date ranges, safe aggregate CSV exports, campaign link builder, and live visitor polling.
- Added 90-day detailed retention and 30-minute idle-session closure to the existing scheduler.
- Documented the deliberate absence of IP/city/ISP collection because forwarded metadata is not authenticated across the current shared Tunnel ingress. Advanced heatmaps, long-term aggregates, reaction integration, retention controls and Excel/PDF exports remain unfinished.
- Source changes passed isolated PostgreSQL migration, browser, Compose, and Docker image CI checks. Production backup, deployment, runtime verification, and end-to-end production validation remain pending.
- Follow-up source changes added 50-row visitor pagination/search/basic filters, a real Toronto weekday/hour session-start heatmap, new-versus-returning browser-reference counts, and comparisons with the immediately preceding equivalent period.
- Consent withdrawal and event writes now serialize on a per-visitor PostgreSQL advisory lock; withdrawal scrubs data, deletes detail, and retains a redacted 24-hour tombstone against in-flight requests. Fixed WebKit-only cancelled-prefetch error classification and stabilized the withdrawal browser assertion.
- CI run `53059884517` passed after casting the advisory-lock result for Prisma. The overview now also includes active session average, pages per session, new/returning browser estimates, and scroll completion estimates.
- Added authenticated same-origin campaign creation, saved campaign links, and reporting-period counts from consented sessions. CI run `53062203359` passed including isolated migration, 9 Playwright scenarios across Chromium/Firefox/WebKit, Compose validation, and image build.
- Added an audited administrator control for detailed analytics retention (7–365 days). The scheduler reads the current bounded policy and applies a changed policy on its next retention pass; increasing retention cannot restore records already removed. CI run `53062893698` exposed shared-database browser-test interference; the E2E write is now limited to Chromium while every engine checks the setting control.
- Added recorded top collection and top traffic source metrics to the analytics overview; both show empty-state labels when no matching session or page data exists. CI run `53063496307` passed these changes across Chromium, Firefox, and WebKit.
- Added an additive daily aggregate table. Before expiring detail, the scheduler upserts Toronto-day page/poem view counts, completion milestones, active time, and source session counts, then removes visitor/session detail in the same transaction. CI run `53066508163` passed: retention runs twice against two synthetic 100-day-old sessions and checks counts, active-time totals, no double aggregation, detail deletion, archived reporting windows, and date boundaries.
- Added a weekly return-cohort view from consented first-seen/session data. 7-day and 30-day return rates only use references whose observation window has matured and are bounded by configured detail retention. CI run `53069532290` passed the seeded cohort browser assertions across Chromium, Firefox, and WebKit.
- Added authenticated aggregate XLSX and PDF downloads beside CSV. Spreadsheet values are inline text with formula-like prefixes neutralized; PDFs include Words by Simran report metadata and locally bundled Indic script fonts. Isolated route/browser verification is pending.

# Phase 2 — Admin, branding, and rich writing foundation (2026-12-31)
- Added additive owner/developer admin roles, self-change protection in the dashboard, locked last-owner safeguards, session revocation on disable, operator-attributed CLI actions, and interactive independent TOTP-protected admin creation/reset commands.
- Replaced public “Words by Pratik” identity with Simran defaults and added database-backed website name, author, introduction, biography, and copyright settings. Admin credentials/identity are not automatically modified.
- Added safe Tiptap structured writing storage with validated marks/nodes and React allowlisted rendering, keeping legacy/plain text for search and existing poem compatibility.
- Added Punjabi/Gurmukhi language selection and system font fallbacks alongside existing Unicode/RTL support.
- Bundled Noto Sans/Serif Devanagari, Noto Sans/Serif Gurmukhi, and Noto Nastaliq Urdu locally; interactive authenticator enrollment now reads the configured site name for the issuer label.
- Added an administrator activity log with pagination and resource filters that omits raw sensitive detail payloads.
- Added regression tests for multilingual round-trip, safe rich rendering, and rejection of unsafe editor data.
- Production migration/deploy is pending the existing reviewed host deployment command; no production database or container was changed by this source-only work.

## Current QA hardening
- Isolated browser-test fixtures by browser project and retry so retries cannot act on another run's collection.
- Waited for the admin visibility action to return its persisted state before validating the public hidden-collection 404.
- Added an explicit response status assertion for hidden collections in the cross-browser workflow.
- Converted the dashboard's recent-writing table to readable stacked mobile rows and added a viewport-bound test for its edit date.
- Compose validation now uses the committed example env file as an isolated file input instead of writing under `/opt` on CI runners; production defaults remain under `/opt/poems/config`.
- Installed OpenSSL before Prisma generation in the image build stage to match the Debian Bookworm runtime engine and remove Prisma's OpenSSL autodetection warning.
- Latest verified code revision `c28fd867e12c815ec881b3c34a01385d66b4e64b`: 7 unit tests and 6 Playwright tests across Chromium, Firefox and WebKit; lint, typecheck, production build, npm audit (0 vulnerabilities), Compose validation, and Docker image build passed in GitHub Actions run `52900330487`.
- WebKit's cancelled Next.js prefetch console warnings are ignored only for the exact browser-provided cancellation suffix; actual page errors, unrelated console errors, failed CSS requests, and other failed requests remain test failures. Revision `530a394dae53d7d13ca5e2af22b583095cbaa545` passed CI run `52901303096`.

## 0.1.0 — Initial implementation
- Created an empty-by-default public literary site and a password + TOTP-protected owner writing workspace.
- Added PostgreSQL/Prisma models, draft/public state boundaries, revision checksums, security headers, Docker Compose isolation, CI, and encrypted database snapshot/isolated restore scripts.
- No real writing or visitor data is included. Production deployment remains pending.


## Unreleased

- Added consent-gated, same-origin logging for observable copy, cut, context-menu, drag, print and save deterrence interactions. Events store only the action category and associated poem/page, deduplicate by page and category, never include copied text, and can be disabled independently in protection settings.
- Added a live watermark preview that reflects the current text, opacity, angle, and enabled state.
- Added a retention-bounded recent protection interaction table with poem link and Toronto timestamp, alongside aggregate event counts.
- Extended the interactive analytics trend to compare daily page views and sessions on a shared accessible scale, including archived session totals and a table alternative.
- Added exact-text Unicode find/replace to the writing studio with next-match selection, single/all replacement, and a hard match cap.
- Added selection-scoped uppercase, lowercase, and title-case actions that transform text nodes while retaining their inline mark structure.
- Added official Tiptap superscript and subscript controls, reusing the existing safe semantic renderer allowlist.
- Added cross-browser print-media regression coverage confirming public poem text is replaced by its copyright notice.
- Added public poem reading controls for adjustable type size and line spacing, plus an accessible page-progress indicator; preferences stay in memory and do not create analytics identifiers.
- Added bounded paragraph and heading line-spacing presets and logical indentation controls to the writing studio, with safe structured rendering and validation.
- Added authenticated edit-revision preflight and atomic server update checks so stale concurrent poem edits are rejected without clearing the in-page form; added a two-session regression workflow.
- Added side-by-side saved/current poem revision comparison and confirmed restore. Restore appends a new immutable revision, retains publishing settings, and rejects stale restores.
- Added an administrator-only single-poem DOCX export using the existing JSZip dependency, with Unicode/blank-line preservation, mapped validated rich formatting, RTL paragraph metadata, and a content checksum.
- Added an administrator-only paginated PDF export for individual poems using the existing PDFKit dependency, with multilingual font selection, stanza layout, private/no-store delivery, and a checksum.
- Added a narrow-screen writing toolbar disclosure with an accessible expanded state, 44px tool targets, 16px selectors, and a bounded scrollable panel; desktop keeps its persistent toolbar.
- Added live desktop/phone writing previews using the current structured editor state, selected title/language, configured author branding, and light/dark reading surfaces.
- Added seven-day bounded writing recovery in per-tab session storage, with validation, explicit restore/discard controls, title/slug/language restoration, and clearing after a successful poem save.
- Fixed multilingual PDF export font embedding with licensed static TrueType assets and per-script runs; reserved bottom safe-area space so fixed mobile admin navigation does not cover writing controls.
- Extended engagement analytics disclosure and Playwright coverage for consented protection events and post-withdrawal silence; preserved older JSON settings through a defaulted event-logging field.
- Corrected editor browser assertions to verify the heading and outline for the actual cursor-active paragraph.
- Added a per-poem protection override control that can inherit global policy or save validated custom browser deterrence switches; changes are administrator-authenticated and audit logged.
- Expanded the writing toolbar to Heading 1 through Heading 6, safe highlight colour selection, and a navigable document outline with click-to-focus heading navigation.
- Added filter-preserving server pagination and search/filter controls for analytics sessions.
- Added a responsive daily page-view line chart with keyboard/pointer point inspection, an accessible live value readout, and a table alternative; values come only from the existing recorded daily counts.
- Added consented visitor return cohorts and aggregate XLSX/PDF analytics report downloads alongside CSV.
- Added administrator-configurable, audited public poem protection settings for scoped copy, context-menu, drag, shortcut, print, watermark and hidden-tab behavior.
- Added Unicode-aware live writer counts for words, characters, stanzas and estimated reading minutes; visitor profiles now summarize all retained sessions while showing a bounded recent timeline.
- Verified the protection settings round trip in Chromium, Firefox and WebKit; hidden-tab concealment remains a separate optional control.
- Added an administrator-only author export centre for individual Unicode poem text, Markdown and structured JSON downloads.
- Added anonymous poem appreciation/unlike with a purpose-specific cookie and duplicate prevention; the action is separate from optional analytics.
- Added an additive `PoemLike` table migration; production migration remains pending the normal verified release backup/deployment workflow.
- Export centre browser tests passed in CI run `53072848861`; like/unlike and same-origin browser checks passed in run `53073412669` before image validation completed.
- Full CI for anonymous poem appreciation and its additive database migration passed (run `53073412669`), including the production Docker image build.

- Added a moderated public poem-comment workflow: consent-independent submission without email/IP collection, same-origin and byte limits, pending-only visibility, one-minute browser-token throttling, audited administrator moderation, and responsive status queues.
- Corrected the writing recovery E2E workflow to reopen the compact formatting disclosure after its intentional collapsed reset.
- Connected successful poem link shares to consent-gated analytics and added actual poem-like and comment moderation totals to engagement reporting, clearly separated from analytics-consented events.
- Added a bounded administrator-only full writing archive download containing structured JSON, Unicode Markdown, metadata, and SHA-256 integrity entries; the archive includes current private/draft records and is delivered with no-store headers.
- Added an administrator-only ZIP archive for current poem sources, with a manifest, checksums, Unicode Markdown and structured JSON, bounded by 500 records and 25 MiB of source text.
- Added a moderated guestbook with public and author-private entries, a public approved-only reader page, an administrator review queue, and audit events that omit submitted content.
- Added public and author-private guestbook submission, separate browser-token throttling, review moderation, and a public page that only reads approved public entries.
- Added `scripts/release.sh`, a source preflight that validates the exact pushed commit and CI before invoking the existing owner-run production release workflow.
- Added a private browser-local saved-poems list; it stores only public poem link metadata and creates no account or analytics profile.
- Added an escaped, dynamic RSS feed for published/indexable public poems; feed items include explicit excerpts only, never full poem bodies.
- Fixed the writing preview E2E interaction by closing the expanded sticky mobile toolbar before testing controls below it; serialized browser projects over the shared CI database to avoid guestbook moderation fixture races.
- Added an authenticated poetry-card studio with ten starter looks, multilingual typeface choices, local background handling, adjustable output dimensions, editable colours/alignment, optional copyright attribution, PNG/JPEG downloads, and browser-local named custom templates.
- Added administrator-managed light/dark appearance palettes, safe typography and content widths, a live preview, saved system/light/dark default, audited DB settings, and runtime CSS variables without migrations.
- Expanded the XML sitemap to public informational pages, visible collections with published public writing, and indexable published poems. Added a private-draft exclusion fixture/assertion and corrected retry-stable Playwright selectors for the card studio and guestbook moderation flow; CI rerun pending.
- Added private snapshot-based book projects with chapter and poem ordering, page-break controls, additive schema migration, and EPUB/DOCX/print-PDF/Markdown/text export implementations. 63 local unit tests pass, including Unicode, stanza spacing, XML escaping, DOCX trim/page breaks, and PDF trim; isolated browser/migration CI is pending.

- Added a private contact inbox: validated same-origin public submission, bounded input, honeypot, purpose-specific browser-token throttling, no automatic SMTP, authenticated search/status filtering/pagination, and audited read/archive/spam actions. Added an additive private-message migration and cross-origin/public-submission/admin-triage browser coverage. Pending isolated CI.
- Fixed the manuscript E2E field label to match the accessible “Title” control, and corrected narrow mobile appearance palette sizing after CI exposed overflow. Production remains untouched.
- Added confirmed permanent deletion for individual private inbox messages with a content-free audit event and browser coverage. Automatic message retention is still not implemented.
- Added a measured administrator review queue to the overview for pending comments, pending guestbook entries, and unread private messages. Counts link to their respective queues and use database records only.
- Tightened the mobile appearance panel sizing and made the book-title browser locator exact after CI identified intrinsic grid overflow and ambiguous accessible-name matching.

- Added an ordered, internal-only session journey to individual analytics session details, with previous/next page paths, measured active/elapsed durations, and page links. Unit coverage verifies order and empty sessions.
- Follow-up CI review: the exact Title field locator passed; the manuscript test then exposed an ambiguous “Move chapter” button match when chapter ordering controls were present. Scoped the action selector to an exact accessible name and capped the appearance settings panel against the mobile viewport after the previous parent-form constraint did not eliminate the observed intrinsic-width overflow.
- Added an authenticated system health page reporting live DB reachability/size, app process uptime/revision, and scheduler heartbeat, plus a read-only backup status page. Host backup archives and keys remain unmounted. The backup job atomically publishes only a sanitized verified snapshot record, and the owner-run release updates the project-specific systemd backup unit safely.
- Added read-only administrator system health/backup status views, scheduler heartbeat and backup verification metadata handoff through a protected runtime directory, and release revision display. Host archives/keys and arbitrary service commands remain unavailable to the web app; source-only checks pass and production is unchanged.
- Added an authenticated administrator search palette for poem and collection titles/addresses, with a bounded no-store API, keyboard shortcut, dialog focus management, and a searchable collection destination. Also corrected the mobile editor so opening Find/Replace closes the sticky formatting toolbar that had covered its controls; browser tests cover these flows.
- Extended the bounded private author archive with retained poem revision JSON/Markdown, saved-by administrator attribution, timestamps, and persisted revision checksums. Added 500-revision/25 MiB safeguards and archive round-trip/browser coverage.
- Stabilized the admin responsive browser assertion by waiting for two animation frames after each viewport change before measuring horizontal overflow; the captured mobile rendering had fit, while the immediate measurement returned stale geometry.

## Source QA follow-up — 2027-01-01

- Fixed mobile admin header width at 420px and below while preserving an accessible administrator role label.
- Corrected mobile writing E2E toolbar state before paragraph formatting assertions.
- Corrected archive browser coverage to assert the seeded synthetic poem's current JSON source; saved revision content remains covered by the focused archive unit test.
- Added accessible horizontal breakdown charts to device, traffic-source, and poem analytics pages, using actual filtered records and retaining the underlying tables.
- Corrected the editor browser test to verify superscript and subscript on the actual selected Punjabi text after replacement.
- Added bounded per-poem watermark text/opacity/rotation and copy-warning overrides with an admin preview and public rendering coverage.
- Made the mobile multilingual editor formatting regression deterministic by targeting the final verse before applying heading and superscript/subscript marks.
- Strengthened the owner-run release deployment gate with an outside-in HTTPS health check and backup-timer state assertions; documented the checks without executing production deployment.
- Scoped the per-poem copy-warning E2E assertion to its notification component.
- Connected the media library to the Tiptap writing studio using structured, allowlisted internal image nodes, alt text and captions; public publication checks that referenced media is explicitly public, and public/scheduled media cannot be made private while referenced.
- Analytics visitor histories now paginate sessions, and previous-period page/session totals include archived aggregates without claiming retained unique-browser precision outside the retention window.
- Corrected the React 19 analytics breakdown SVG hydration mismatch by removing the nested SVG `<title>` while preserving accessible labels and keyboard interaction. Saved campaign reporting now includes retained consented sessions, page views, and mean active duration. The editor adds bounded paragraph spacing controls and preserves them in safe public rendering and author PDF/DOCX exports.
- Added explicit automatic, left-to-right, and right-to-left writing direction controls for paragraph/heading blocks; safe public rendering and Word/PDF exports honor the selected direction.
- Aggregate analytics PDF exports now include a top-10 chart built from the same recorded count dimension as the table, and state clearly when the selected period has no activity.
- Added locally hosted editorial, sans-serif, and handwriting typefaces to the editor family picker; no font CDN requests are needed.
- Added an accessible measured engagement chart with accurate action units and keyboard coverage; the detailed count table remains complete.
- Fixed the media-delete browser assertion to target its specific live status region when an upload status is also present.
- Corrected analytics week/month/year presets to use Toronto calendar periods and DST-aware local-midnight boundaries; added regression tests.
- Preserved text selection when the editor’s native typeface selector receives focus, and stabilized cross-browser viewport measurements.
- Added format painter controls that copy and apply allowlisted text and block formatting in the writing studio.
- Made browser regressions less fixture-dependent by asserting the rendered range label and positive measured source totals instead of hard-coded seeded counts.
- Updated the public privacy notice to match active private contact messaging and long-term non-identifying aggregate retention; clarified that reader registration/email remains unavailable.
- Preserved rich-text selection while applying typeface and block-layout settings from native editor dropdowns, and corrected the writing regression flow to format the intended verse.
- Corrected the media upload guidance: normalized images strip embedded camera/location metadata; descriptive alt text and captions are set separately in the library.
- Stabilized the rich-format browser check by selecting the intended verse text explicitly before applying superscript and subscript.
- Made scroll-completion estimates account for short pages that fit in the viewport and record every milestone crossed in a single large scroll update.
- Added safe, structured writing tables with a compact insert/edit toolbar and bounded semantic rendering plus text and Word exports.
- Expanded individual poem analytics with date filters, previous-period view comparisons, daily charts, archived-view merging, retained-browser estimates, reading milestones, actual likes/comments, consented shares, and a direct link from the writing list.
- Added locally inserted special characters and poetry-oriented emoji to the editor’s accessible responsive insert menus.
- Added audited chapter renaming and confirmed removal of a manuscript snapshot without changing its source poem.
- Added server-paginated, title-searchable, status-filtered author exports for larger poetry libraries.
- Added private per-administrator in-app notices for incoming contact messages, comments, and guestbook entries.
- Added the additive `AdminNotification` migration and privacy-safe notification delivery tests.
- Added administrator-configurable public heading typeface and default poem line spacing with bounded, backward-compatible settings and live light/dark previews.
- Added server-side minimum page-view and active-reading-minute filters for analytics sessions, with pagination state retention and bounded query parsing.
- Added rich writing links restricted to internal poem routes or HTTPS destinations; sanitization prevents unsafe schemes and public rendering preserves safe links.
- Updated author archive documentation to include retained revisions and clarified current analytics engagement/export status.


### Added
- Added local GeoLite database status and a server-only MaxMind lookup helper gated by an explicit verified-origin prerequisite. Compose mounts optional City/ASN files read-only; a credential-safe, restricted daily updater is supplied but stays inactive until its owner-managed configuration and service are installed. Analytics still records no IP or location through shared Tunnel ingress.
- Added chronological 7-day and 30-day returning-reader cohort rate charts, calculated only for cohorts mature enough to complete each period and backed by the existing complete-count table.
- Added an accessible retained-session comparison chart for saved campaign links on the campaign builder, alongside each campaign's existing page-view and active-time figures.
- Added private, non-destructive media derivatives with centered framing presets, bounded resize options, metadata-stripping processing, and audit records.
- Added a per-day deduplicated, content-free admin notification when scheduled publishing or maintenance jobs fail.
- Added an explicit accessible close control to the scoped public copyright warning while retaining share and timed dismissal.
- Added an aggregate internal navigation flow chart and route table to page analytics, based only on adjacent consented page views in the selected period.
- Bounded watermark color, font size, and independent repeat spacing settings with live global/per-poem previews. Session-reference preview uses a fixed non-reader sample only, and browser assertions check computed spacing and repeated samples.
- Optional consent-gated pseudonymous session reference in public poem watermarks, with per-poem settings, cache prevention, withdrawal clearing, and browser regression coverage.
- Narrowed a WebKit-only cancelled admin route-prefetch diagnostic so real navigations and other request failures remain covered.
- Added a current-session active writing timer that pauses while the tab is hidden or idle, with unit and browser assertions.
### Fixed
- Kept the live appearance preview’s sample accent chip readable when an administrator chooses low-contrast accent colours; the chip now uses the selected theme’s primary text colour.

### Added
- Added drag-handle poem ordering to private book chapters with transactional server persistence and existing keyboard/touch movement controls retained.
- Added browser coverage for dragging snapshots, checking saved order, and narrow manuscript print-preview layout.
- Added adjacent previous-period comparisons to poem detail reports for active reading, completion estimates, likes, approved comments, and consented shares; the share delta is withheld when its comparison period exceeds configured detail retention.
- Added a private inbox reply action that uses validated protected SMTP configuration, confirms success or unavailable delivery, and records content-free reply audit events.
- Added optional private reader profile photos with an additive migration, signature-checked square image optimization, authenticated no-store retrieval, same-origin updates, and deletion cleanup.
- Expanded the media uploader with bounded multi-file selection and drag/drop, sequential existing-server validation, and retryable partial batches.
- Added private media-library folder labels, Unicode-safe validation, indexed filtering, and folder-preserving transformed copies.
