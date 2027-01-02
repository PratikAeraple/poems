# Overnight development progress — Words by Simran

## Active checkpoint — 2027-01-02

- Repository tip before this checkpoint: `468098e` on `main`; local work adds an additive `Reader.pendingEmail` field and `CHANGE_EMAIL` token kind. Reader email changes remain pending until a 30-minute one-use hashed token is confirmed; confirmation revokes reader sessions. The request is same-origin/session protected, rate limited, and returns unavailable without SMTP without modifying the account. Browser coverage checks anonymous/cross-origin denial and SMTP-off fail-closed behavior.
- Corrected cross-browser regression coverage to locate the Recent writing section by its heading after homepage section order became configurable.
- CI `53236527798` failed on genuine WCAG checks: reading-control accessible-name mismatch, undersized poem-tag target, and sidebar accessible-name mismatch. Source corrections now align accessible names to visible content and give tag links a 24px target. CI `53236330255` also failed on the same stale homepage assertion. Both failures are being fixed in this checkpoint; fresh exact-revision CI is required.
- Local lint, TypeScript, 118/118 unit tests, optimized production build, and diff checks pass for the current source batch. Production has not been accessed or changed.
- Next: verify migration + E2E and accessibility in exact-revision GitHub Actions, fix any reported issue, then continue the remaining Phase 3–10 backlog. Owner-run deployment remains separate.

## Current live checkpoint — 2027-01-01

- Source-only writing-studio checkpoint: added a bounded 8–96px custom font-size control, selection-preserving preset and custom sizing, one-pixel increase/decrease, and reset-to-default actions. Unit coverage verifies bounds and malformed-size rejection; CI `53229524496` passed the custom editor browser assertions across the configured browser suite after stale chart selectors were corrected. Local lint, typecheck, 108/108 unit tests, optimized production build, shell syntax, and high-severity dependency audit pass. Production remains untouched.
- Analytics source checkpoint: saved campaign reports calculate an equal-length immediately preceding period from retained consented sessions and label zero/new activity explicitly. All-time or oversized ranges say comparison is unavailable because those rows cannot support the comparison; archived source totals are not treated as campaign detail. Unit coverage is added. Browser coverage uses a separate opted-in anonymous context to verify actual campaign attribution and current/prior counts. Lint, typecheck, and 108/108 unit tests pass locally. Production remains untouched.
- Website settings checkpoint: branding now accepts at most eight HTTPS-only social links in `Label | URL` format and renders them through an accessible footer nav. Legacy JSON records without the field get an empty list; JavaScript schemes, URL credentials, malformed lines and excess links are rejected. Unit and settings/public-footer E2E coverage are added; 110/110 unit tests plus lint/typecheck pass locally. No migration or production activity.
- Visitor management checkpoint: added allowlisted server-side sort fields for visitor reference, first/last visit, country, device, browser, and OS, stable ID tie-breaking for pagination, and filter/sort retention in paging links. Desktop table headers and mobile sort links expose the same full-result ordering. Unit tests reject unknown sort keys; E2E covers desktop country sorting and mobile browser sorting. Local lint/typecheck and 111/111 unit tests pass; CI pending.
- CI `53228523687` found one additional chart E2E selector still addressing the first SVG globally; a campaign chart legitimately precedes the source chart. The assertion now scopes to the accessible source-chart group. This is a test locator correction, not a product metric change; full validation continues on the next source revision.
- Latest pushed revision is `24fe29f` (`main`); Actions `53230406927` is pending. `846247d` passed full CI run `53229524496`, including custom editor sizing and the corrected source-chart selectors. Campaign period code is included in that pass; the newer live attributed-session E2E in `74929a8` is running in CI `53230099859`. Production remains untouched.

- `f150262` passed CI `53226214106`, including the hidden-category content check and private media derivative workflow. Current pushed source tip is `30051ba`; CI `53227195691` is running the 390px campaign-chart screenshot/no-overflow browser check, while `53226570937`/`53226920955` validate the retention and campaign chart batches.
- Actions `53227195691` exposed strict-mode ambiguity after the new campaign chart duplicated its name in chart/table/saved-row; Actions `53227297353` also reported an older source-chart readout selector matching the newly added campaign chart. Both E2E checks now scope to the saved row or specific source chart panel. The GeoLite source batch is pushed as `97f1794`; its full CI and this selector correction are pending.
- Pushed browser corrections as `f150262`; CI `53226214106` is running. Independently added cohort retention-rate charts that use only mature, consented cohorts, cap impossible counts, and omit immature windows. The existing numeric cohort table stays authoritative; the SVG bars add a chronological 7-day/30-day view with accessible values. Unit and E2E assertions were added; local lint/typecheck passed for the browser corrections, and the combined feature batch is under validation.
- [TESTED] Visitor analytics table has accessible per-column visibility and ordering controls with bounded browser-local preferences; the analytics browser flow passed in Chromium, Firefox, and WebKit in run `53217387741` before its unrelated editor-navigation failure.
- Production remains untouched; this persistent source goal continues after this batch.
- Pushed cohort charts as `ce0cfc4`; CI `53226570937` is running. The next source-only increment adds a campaign-session chart based on retained consented campaign attribution; no source dimensions are inferred from long-term archives.
- Campaign-chart local validation: lint, typecheck, 103/103 unit tests, optimized build, and `git diff --check` pass. This follow-up has no schema migration and no production data or configuration changes.
- Campaign browser coverage also captures the saved-campaign chart at 390px and rejects document-width overflow; this screenshot will be available as a CI artifact after the next run.
- Added `maxmind` as an optional local-reader dependency, file freshness/size reporting, an explicit verified-origin gate, a read-only `/opt/poems/geoip` Compose mount, and a root-only-output-suppressed updater plus scoped systemd service/timer source. No analytics ingestion calls the lookup, so geographic collection stays disabled. Local lint/typecheck, shell checks, 105/105 unit tests, optimized build, and dependency audit pass. Compose validation initially hit the protected production app env file during config loading; re-running with `POEMS_APP_ENV_FILE=/dev/null` validated the source Compose without reading production configuration.
- `systemd-analyze verify` accepted the new updater unit/timer and `bash -n` passed; the verifier printed only two warnings from unrelated host xfs scrub units.
- [TESTED — CI `53221204989`] Added keyboard-operable, accessible SVG donut and value-table views for actual filtered traffic-source and coarse device-category shares. No IP or location data is introduced; synthetic records without trustworthy UA classification remain Unknown. Browser coverage verifies chart keyboard state, table disclosure, source results, and Unknown category fallback.
- [TESTED — CI `53221204989`] Per-poem watermark preview updates immediately for text, opacity, angle, enabled, and repeated controls. It renders repeated samples only when selected and states honestly that browser deterrence cannot stop OS capture.
- [IMPLEMENTED, FOLLOW-UP CI PENDING] Added globally and per-poem configurable watermark colour and 8–36px font size, plus independent 20–180px horizontal/vertical repeat spacing. Legacy settings default to warm brown/16px/60px/42px. Public rendering and both previews use validated values. E2E checks save/reload, author previews, spacing, and public render; unit tests cover fallback and invalid values. Local lint/typecheck/99 units/build pass. Run `53222603624` reached this test and failed on locator strictness because repeated samples intentionally create six spans; assertion now selects the first sample. The local Playwright server timed out waiting for `/api/healthz`; isolated CI is the next browser verification.
- [IMPLEMENTED, FOLLOW-UP CI PENDING] Global and per-poem previews now show a fixed, explicitly labelled pseudonymous reference example only when the optional session-reference setting is enabled. It does not call the public endpoint, use a stored identifier, or show a real reader reference. Browser assertions cover the toggle state; repeat spacing uses computed CSS assertions after CI showed the browser normalizes row/column gaps to shorthand.
- [IMPLEMENTED, LOCAL — CI PENDING] Page/Reading analytics now show the most frequent adjacent internal page transitions for consented sessions, aggregated in PostgreSQL within the selected interval and capped to 20 edges. The result has a chart, readable route table, and no-data state; it never includes external browsing. Unit coverage checks session isolation, adjacent order, external-path exclusion, and result limits; Playwright checks the page section. Lint/typecheck, 100 unit tests, and optimized build pass.
- [IMPLEMENTED, LOCAL — CI PENDING] Public copyright warning now has an explicit accessible close control with a touch-sized target, in addition to the original share action and timeout. Browser coverage checks dismiss behavior; local lint/typecheck, 100 unit tests, build, and shell checks pass.
- [IMPLEMENTED, LOCAL — CI PENDING] Failed scheduled publishing, analytics-retention, and reader-cleanup tasks now create one generic in-app notice per task per Toronto calendar day for active administrators. Notice text contains no exception details, submissions, or personal information and links only to the internal system-health page. Unit tests cover date bucketing, task allowlisting, and invalid dates. The navigation-flow feature and scheduler notice together pass 101 unit tests; lint, typecheck, and shell checks pass. The current CI run includes the earlier page-flow commit; the scheduler notice needs the next run.
- [IMPLEMENTED, LOCAL — CI PENDING] Media library can now derive a private transformed copy using centered square/4:5/16:9 crops and optional 800/1200/1600/2400px maximum width. The source is never overwritten, output remains private, and the audited operation does not place file contents or paths in logs. Unit tests cover EXIF orientation, crop dimensions, no enlargement, and declared-format validation. Playwright covers authenticated transformation, cross-origin denial, derivative retrieval and source use. Lint/typecheck, 102 unit tests, optimized build, shell checks, and dependency audit pass locally.
- CI run `53211742021` found a stale cross-browser E2E expectation: browser projects intentionally share the isolated test database, so Firefox sees the name already changed by Chromium. The test now accepts the persistent pre-test greeting and still verifies each browser can update it; this is a test correction, not a product-code change.
- [IMPLEMENTED, LOCAL] Poetry-card canvas overflow is now explicit: exported PNG/JPEG is blocked while any selected lines are omitted, and the author gets a clear instruction to shorten the excerpt or reduce its size. E2E covers the overlong and recovered cases; lint/typecheck/92 unit tests pass, with CI pending.
- [IMPLEMENTED, LOCAL] The card studio can remove a selected browser-local custom template after confirmation. E2E covers saving and removal; cross-browser CI is pending.
- [IMPLEMENTED, LOCAL] Release preflight now accepts only the newest exact-SHA `CI` workflow result. Older success no longer overrides a later queued, running, or failed attempt; unit tests cover ordering, workflow filtering, and missing states. Shell checks, lint, typecheck, and 95 unit tests pass; CI pending.
- CI run `53212293485` exposed a stale E2E summary-text selector after the visitor column panel was relabelled; the browser workflow stopped at that selector before exercising reorder. The selector now matches the visible label; rerun with the latest source.
- [IMPLEMENTED, LOCAL] Added a separate, explicit link/unlink workflow for verified reader accounts and their currently consented browser reference. It never auto-links on login; the account UI explains that retained activity and verified email become visible to admins. Consent withdrawal clears the association, reader deletion cascades the linked history. Admin visitor tables/profile show identity only for linked readers. Additive migration and same-origin/API/browser coverage are in progress; location/IP remain uncollected.
- [IMPLEMENTED, LOCAL] Runtime image smoke now resolves Tiptap, PDFKit, Sharp, and JSZip dependencies and executes rich JSON parsing inside the read-only container. Shell validation passes; Docker-backed CI will verify this.

Current pushed source tip at checkpoint start: `7bd3c11` (`main`). CI `53208825622` passed all checks, Chromium/Firefox/WebKit and production-image runtime smoke. CI `53209394000` exposed a browser-test collision with the existing comment throttle; the regression now uses an isolated context. Production remains owner-operated and unchanged.

Statuses describe repository implementation; **TESTED** means a test exists and passes in the stated environment, while **PRODUCTION VERIFIED** requires live production evidence. No new source in this assignment is production verified yet.

## Phase 3 — first-party analytics

- [IMPLEMENTED] Analytics overview now includes actual poem appreciation, approved comment, and consented link-share totals. Their notes distinguish normal engagement from optional consent-based events and detail retention. Existing archive aggregation is not applied to these actions because the archive does not preserve them; share totals are explicitly retention-bounded.
- [IMPLEMENTED] Administrators can filter the recent protection-interaction table by one of six allowlisted event types without changing aggregate engagement counts. Browser coverage checks an existing context-menu event, then filters for print events and gets an honest empty state.
- [TESTED] Visitor table columns can be customized and persisted locally; mobile visitor cards continue to show the full record. Browser coverage verifies hide/reload/restore; malformed preferences are ignored, duplicates/ranges are normalized, and an empty selection falls back to all columns.
- [TESTED] The visitor list supports allowlisted server-side sorting by reference, first/last seen, country, device, browser, and OS with stable tie-breaking and filter-preserving pagination. Desktop and mobile sorting passed CI `53232271400`.
- [TESTED] `/admin/analytics/poems/compare` compares up to six poems with period filtering, archived plus retained view/time/completion totals, actual likes/comments/shares, normalized per-open metrics, accessible charts, and a table. Archived unique-reader figures are omitted. Unit and browser tests passed CI `53232271400`.

- [TESTED] Consent-first visitor/session/page tracking; decline and withdrawal; administrator exclusion; validated same-origin endpoints. Existing analytics security, browser, retention, and archive tests.
- [TESTED] Visitor and session detail, page/poem/source/device/geography placeholder sections, 10-second live polling, Toronto filters, activity heatmap, campaign-link persistence, configured detail retention, additive daily archive and reporting/CSV merge. CI run `53066974009` passed these changes before this assignment; re-run against current HEAD after each new batch.
- [TESTED] Weekly 7/30-day cohort retention uses first-seen cohorts, return sessions within each window, maturity-specific denominators, and the configured detail-retention boundary. Isolated database/browser assertions passed in CI run `53069532290`.
- [IMPLEMENTED] Session details now render the actual ordered internal-page journey with previous/next internal paths, per-page active/elapsed time, and links only to internal pages. A pure journey helper has unit coverage; cross-browser CI is pending. Protection event-type filtering and visitor table column controls are implemented; session filters include reference/source/browser/device/minimum page/minimum active-time constraints.
- [IN PROGRESS] The engagement report combines consented share events with separate actual like and moderated-comment counts; saved campaigns and selected poem comparisons have actual-data comparisons. Broader report/chart comparisons remain.
- [TESTED] Responsive page-view trend chart with keyboard/pointer focusable points, live point readout, peak summary, and table alternative. CI `53149619632` passed including Chromium/Firefox/WebKit browser assertions.
- [TESTED] The overview trend compares recorded daily page views and sessions, merging archived session counts with retained details and adding a shared scale, dual legend, and table column. Isolated chart, archive fixture, and recent-event report browser checks passed CI `53153483729`.
- [TESTED] Server-side session search by session or visitor reference, source/browser/device filters, and 50-row pagination. Isolated browser assertion and CI `53150056205` passed.
- [IN PROGRESS] Source, device, retention cohort, campaign, engagement, and overview charts have accessible tables/readouts. Campaign prior-period comparison is implemented with browser coverage; broader comparisons across poem reports and additional chart families remain.
- [IN PROGRESS] Consent-based engagement reports now include a measured interactive breakdown chart with complete counts retained in the table and accessible readouts labelled as actions, not sessions. Browser coverage exercises keyboard focus. Local checks passed; CI pending.
- [TESTED] Authenticated aggregate CSV/XLSX/PDF downloads with formula-safe inline spreadsheet text, report metadata, bundled Devanagari/Gurmukhi/Urdu PDF fonts, openpyxl/PDF parser checks, and CI run `53070528845`.
- [BLOCKED] Country/city/ISP/IP reporting until an authenticated trusted proxy boundary replaces/isolates shared Tunnel ingress; never trust forwarded headers directly.
- [IMPLEMENTED — GATED] Local GeoLite City/ASN lifecycle/status, freshness reporting, read-only mount template, restricted updater and optional systemd units are provided. IP/location collection remains disabled until a verifiable trusted proxy boundary exists.
- [IN PROGRESS] Analytics privacy/consent, retention, aggregation, export, source attribution, journey, and chart regressions are covered by unit and isolated browser tests. Owner deployment verification is intentionally separate; geographic collection stays disabled pending an authenticated origin boundary.

## Phase 4 — protection and copyright

- [TESTED] Existing scoped public poem selection/copy/drag/print deterrence and a basic author watermark; safe renderer and existing protection tests. Print mode now has cross-browser regression assertions for poem concealment, replacement notice, current year, and canonical link (current local source; CI pending).
- [IMPLEMENTED] Global administrator-configurable Standard/Strict/Maximum/Custom policy, bounded watermark settings, audited saves, public renderer integration, configurable warnings and isolated browser round-trip coverage. Local unit/build checks passed; E2E/settings CI run `53071675262` passed across Chromium, Firefox, and WebKit.
- [TESTED] Additive per-poem protection override JSON, audited server action, inherit/custom controls, public renderer merge, and browser tests passed full CI `53152444923` across Chromium, Firefox, and WebKit. A previous failure was an outdated random fixture expectation and was corrected.
- [TESTED] Consented, same-origin, deduplicated protection interaction capture (`copy`, `cut`, context menu, drag, print/save shortcuts) stores only event type and poem/page association; the owner can disable logging separately. E2E checked accepted-consent ingestion and that withdrawal prevents later events; CI `53152444923` passed. No clipboard or selected text is sent.
- [TESTED] Live watermark configuration preview reflects text, opacity, angle, and enabled state; browser coverage checks it and the event-logging toggle round trip. CI `53152774981` passed. Print notice verification and anti-scraping thresholds remain.
- [IMPLEMENTED] Optional default-off global/per-poem session watermarking uses a no-store endpoint and verifies signed consent plus active session ownership. Withdrawal clears the current client display; local tests pass, with cross-browser CI `53218750830` pending.
- [TESTED] Existing protection-event reports distinguish measured interactions and avoid recording copied text; location-linked protection analytics remain disabled with the untrusted shared ingress boundary.

## Phase 5 — writing studio

- [TESTED] Structured allowlisted Tiptap JSON, legacy text compatibility, Unicode/RTL, local Devanagari/Gurmukhi/Nastaliq fonts; existing safe-rendering tests.
- [IMPLEMENTED] Unicode-aware live words, characters, stanza and estimated reading-minute counts in the writing studio; local unit tests pass; CI run `53071892701` passed across Chromium, Firefox, and WebKit.
- [TESTED] Writing toolbar exposes Tiptap H1–H6, highlight colour controls, and a navigable document outline; rich rendering allowlists/renders all heading levels. Punjabi editor/draft/public assertions passed the three-browser full CI run `53152444923` after correcting the test to reflect the cursor-active second paragraph.
- [IN PROGRESS] Exact Unicode find/replace, selection-scoped case conversion, and superscript/subscript controls are implemented. Run `53155806416` showed the title field test still used substring matching; exact-label locators are now used. Earlier WebKit fractional line-height and cancelled RSC checks were corrected; the newest local batch includes block layout tests and concurrent editing conflict handling.
- [IN PROGRESS] Mobile writing tools use an accessible compact disclosure and touch-sized controls; structured previews use live Tiptap state with desktop/phone and light/dark modes. Seven-day validated per-tab recovery captures writing/title/slug/language and has restore/discard controls. Local lint/typecheck/build and 51 unit tests pass. CI `53160660628` passed the PDF and migration build stages but its editor workflow test forgot to reopen the intentionally collapsed toolbar after reload; corrected E2E test is in the next batch.
- [TODO] Crash recovery is partially handled for same-tab reload and browser restoration; cross-device/offline sync is intentionally absent.
- [IN PROGRESS] Authenticated revision preflight plus atomic server guard rejects stale saves while preserving the current form for reconciliation. The E2E check now targets the specific conflict alert because Next’s route announcer also uses role `alert`; new CI is pending.
- [IN PROGRESS] Admin revision history now compares a saved version side-by-side with current writing and can restore it as a new revision with confirmation and stale-version protection. Cross-browser test covers create, compare, restore, and retained history; CI is pending.
- [IN PROGRESS] CI `53202195208` isolated the publishing rejection to Tiptap's default `link.attrs.title: null`, omitted from the server parser allowlist. The allowlist now accepts null or bounded plain-text link titles and renders them through React escaping. Regression unit and browser checks are local; verify with the next CI run.
- [IMPLEMENTED] Added active writing-time feedback scoped to the current editor session. It accumulates only while the document tab is visible and changed within the last minute; it stores no timing history. Unit formatting tests and a writer browser assertion are added; cross-browser Actions verification is pending.

## Phase 6 — website and customization

- [TESTED] Existing public literary site, dynamic Simran branding settings, responsive admin shell and public poem/collection/search routes.
- [IMPLEMENTED] Administrator shell now has a global keyboard-search launcher for poems/collections, using a server-authorized bounded/no-store endpoint and real records; collection search accepts the launcher target. Mobile Find and Replace closes the expanded sticky toolbar so its controls are reachable. Browser regression added; CI pending.
- [IN PROGRESS] Reading font/line-height, page progress, reader-local paper/night/site themes, focus mode, and browser fullscreen are implemented and covered in current browser tests. Homepage ordering is configurable without a migration; the last missing automated check is current cross-browser CI. Broader public-page visual polish and further appearance fields remain outstanding.
- [IN PROGRESS] Dashboard widgets now support hide/show, reorder, reset, and per-administrator browser-local persistence while every value remains sourced from server database queries. Preference parsing filters unknown/duplicate IDs and appends newly added widgets. Unit and E2E coverage is local; full CI pending.
- [IN PROGRESS] Public poetry library now supports server-side title/excerpt/content search, visible collection, language, writing type, Toronto publication year, stable title/date sorting, and 20-item pagination. Filters are derived only from visible published work and invalid query values are discarded. The year boundary uses Toronto local midnight. No category/tag models exist, so those controls remain unavailable instead of being simulated. Local build passes; E2E and CI verification are pending.
- [IMPLEMENTED — CI PENDING] Public reading controls provide bounded, persisted font-size and line-spacing preferences, page progress, paper/night/site themes, focused mode, and fullscreen. E2E checks reload persistence, theme colors, focus entry/exit, Chromium fullscreen/Escape, and captures the 390px night view.
- [IN PROGRESS] Writing blocks support allowlisted line spacing and up to six logical indent levels, with matching safe public rendering and validation tests. Browser tests assert the stored editor styles; CI is pending.
- [IN PROGRESS] CI captures responsive campaign, mobile navigation, and reader/admin screenshots across Chromium, Firefox, and WebKit; additional recent-screen visual coverage remains. Physical devices are unavailable, so emulated viewport tests are not claimed as device testing.
- [IMPLEMENTED] Public saved-poem list is browser-local and stores only validated public slugs, titles, and save timestamps; no account or server tracking is introduced. Unit and E2E paths are added.
- [IMPLEMENTED] `/feed.xml` is a dynamic RSS feed limited to published, public, indexable poems and explicit excerpts (maximum 320 characters); it omits full poem bodies and is advertised through RSS metadata. Unit coverage verifies escaping and excerpt-only output.
- [IMPLEMENTED] Authenticated `/admin/publishing/cards` renders selected writing into square, portrait, story/status, or bounded custom PNG/JPEG cards; ten starter templates, language-aware fonts, colour/alignment controls, optional attribution, background-image byte-signature/size checks, and device-local custom template storage are implemented. Browser and parser tests are added; current CI is pending.
- [IMPLEMENTED] Website appearance settings persist validated light/dark color palettes, safe font choices, reading/site widths, and default theme in the existing settings record; same-origin admin saves are audited and update CSS variables at runtime, with live local previews. CI round-trip coverage is added; runtime/deployed status is pending owner release.
- [IMPLEMENTED] Sitemap now includes public informational pages and visible collections containing public published work; poem records require `indexable` and published/public status. Test fixtures check private drafts are excluded. RSS feed is excerpt-only and linked from metadata.

## Phase 7 — reader accounts and engagement

- [TESTED] Reader accounts are implemented in `9fa967c`: Argon2id login, single-use email verify/reset, privacy-scoped account-only favourites, reset/session revocation, and account deletion. Signup/reset safely return unavailable/generic responses unless SMTP is configured. CI run `53208825622` passed migration and cross-browser flows; an unverified registration can request a fresh link without account enumeration. OAuth, account email changes, and live SMTP delivery remain unfinished.
- [TESTED] Anonymous poem appreciation/unlike with a purpose-specific HttpOnly cookie, one-way stored browser digest, duplicate prevention, and public published-poem scoping. Additive schema migration and browser interaction/CSRF assertions passed CI `53073412669`. Not connected to optional analytics.
- [IN PROGRESS] Anonymous poem comments use pending/approved/rejected/spam moderation and the guestbook keeps private entries out of public queries. Both have audited admin moderation and browser throttles. Browser-local saved poem links remain available without identity collection. Private messages/inbox and persistent reader favourites are now implemented. SMTP-backed account verification and password reset await protected owner configuration; SMTP replies and email notifications remain outstanding.
- [TESTED] Private-by-default image library with bounded PNG/JPEG/WebP uploads, signature checks, audited metadata/public access, direct-access authorization, persistence mount, server-side pagination/search/usage counts, safe deletion of unreferenced images, centered crop/resize derivatives, and encrypted 7/4/6 media snapshots. Editor insertion and public-media publishing checks are covered by browser tests; media/category browser corrections passed CI `53226214106`. Isolated media restore source is covered by unit tests.

## Phase 8 — author publishing tools

- [TESTED] Authenticated poetry-card studio with ten starter templates, multilingual font selections, bounded controls, and local PNG/JPEG exports; CI `53164832829` and `53166221145` validated the browser flow.
- [IMPLEMENTED] Admin-only individual TXT/Markdown/JSON poem downloads, private/no-store API, structured rich JSON, Unicode/line break preservation and SHA-256 plain text revision checksum; local tests pass, and CI run `53072848861` passed browser authorization and download assertions in all three browser projects.
- [TESTED] Admin-only Word DOCX export packages Unicode, blank lines, validated rich marks and bounded block styles, RTL metadata, and a content checksum. Local checks pass; CI `53158120995` passed the complete cross-browser and production-image workflow.
- [IN PROGRESS] Admin-only PDF export uses existing PDFKit, licensed static TTF fonts, script-specific text runs, stanza layout, authorization and private/no-store delivery. The first CI matrix found WOFF2 subset exceptions; the local TTF fix passes 51 unit tests, build, lint, typecheck and audit. CI with the font assets is pending.
- [IMPLEMENTED] Full author ZIP archive now exports current poem JSON/Markdown and up to 500 saved revision JSON/Markdown files, including private/draft writing, editor structure, saved-by administrator labels, stored checksums, and manifest metadata. Combined source is bounded to 25 MiB; unit and authenticated browser coverage added. Media files are not included; full CI pending.
- [IN PROGRESS] Snapshot-based book projects, chapter/poem ordering, page-break settings, and EPUB/DOCX/PDF/Markdown/TXT exports are implemented with unit coverage. CI `53170358897` found a stale title-field E2E locator; corrected, and the next run must validate migration and exports.
- [IMPLEMENTED] Local source now includes an additive persisted manuscript workspace with poem snapshots, chapters, section/entry ordering, page-break selection and private EPUB, Word, print-PDF, Markdown and text export. Unit coverage passed locally; CI migration, route authorization and end-to-end workflows are pending.

## Phase 9 — security, operations, and quality

- [TESTED] Existing admin password/TOTP/session controls, role checks, protected private content, encrypted database backup/isolated restore scripts, health endpoint, isolated Docker networks and dependency audit baseline.
- [IN PROGRESS] Admin-only system health and backup status pages show measured database reachability/size, media metadata totals, app uptime/revision, fresh scheduler heartbeat, and sanitized last verified snapshot metadata. The backup key and archives remain outside the app; no remote host command is exposed. Encrypted media backup and isolated restore source are implemented; full CI pending.
- [IMPLEMENTED] `scripts/release.sh` remains the single normal-user owner-run entry point. The source batch extends `deploy.sh` to prepare a protected runtime status directory, share scheduler heartbeat read-only with the app, publish a sanitized backup result, pass the source revision, and update only the Poems backup systemd unit. Local lint/typecheck/65 unit/shell/audit/build checks pass; build tracing warnings were resolved. Isolated CI pending.
- [BLOCKED] Production container/DB inspection, backup execution, migrations and deployment require attended host privileges. Keep production unchanged meanwhile.

## Phase 10 — final QA and release

- [TESTED] Existing CI: isolated PostgreSQL migration, lint, typecheck, unit suite, Playwright across Chromium/Firefox/WebKit, Compose validation and production image build. Latest full feature CI run `53073412669`; latest docs-only run `53073970307`.
- [IN PROGRESS] CI includes isolated migration, lint, typecheck, unit tests, Playwright Chromium/Firefox/WebKit, Compose validation, and production-image runtime smoke. New source-level subsets continue to receive E2E coverage and exact-revision workflows; broader recent-screen screenshots and format-specific export integration checks remain.
- [TESTED] CI `53230597349` identified the campaign E2E origin issue. The test rebases its generated path/query onto Playwright localhost; after the response listener was moved before consent and the redundant reload removed, the full corrected flow passed CI `53232271400`.
- [TESTED] The comparison screen's unit, browser, migration/build, and runtime workflow passed full CI `53232271400`. No comparison schema change was needed.
- [TESTED] Appearance settings expose self-hosted literary reading and interface families, and previews apply the selected reading, heading, and interface typefaces before save. Unit and browser round-trip passed full CI `53232540997`.
- [TESTED] The homepage fetches seven recent public poem metadata rows (without complete poem bodies) and queries the true published count separately; browser and production-image CI `53232784882` passed.
- [IN PROGRESS] The homepage now includes up to three real, visible collections containing public published work, with each collection's public piece count and a link to the archive. CI fixtures and a public browser assertion cover the section; pending CI `53234082907`.
- [TESTED — CI `53233710951`] Optional Google reader OAuth includes one-time state, PKCE S256, fixed HTTPS callback/origin validation, bounded provider response reads/timeouts, verified-email requirement, refusal to auto-link existing password accounts, and an additive nullable Google subject/password hash migration. The isolated migration, disabled-configuration behavior, browser matrix, and production-image smoke passed. Live provider sign-in still needs owner-managed Google credentials; none are committed.
- [IN PROGRESS] The poem comparison browser flow now saves actual 1440px and 390px screenshots in CI and checks the phone viewport for page-level horizontal overflow; review is pending in the same new E2E matrix.
- [BLOCKED] Production verification awaits one owner-run deployment after the source release is fully tested.

## Current source-only checkpoint — 2027-01-01

- [IMPLEMENTED — CI PENDING] Public poem readers can choose follow-site, warm-paper, or night reading themes, adjust font size and line spacing, and enter a distraction-free focused view or browser fullscreen. Preferences are bounded and stored only in browser-local storage; no analytics identifier or event is created. Mobile controls retain touch-sized targets. Cross-browser E2E covers theme colors, persistence after reload, spacing, focus entry/exit, and saves a 390px night-mode screenshot artifact for review.
- [TESTED LOCALLY] Reader controls pass ESLint, TypeScript, 117/117 unit tests, optimized production build, and `git diff --check`. No migration or production action.
- Latest pushed revision at this checkpoint: `9b86ff6`. OAuth CI `53233710951` passed; full CI `53236140833` is validating the privacy correction, the 390px viewport sequence, and earlier browser work. Production remains owner-operated.

## Source follow-up — mobile comparison and homepage settings

- CI `53234616085` failed at the 390px poem-comparison overflow assertion (the wide ten-column metrics table expanded the document to 451px). The captured screenshot showed the narrow viewport and the oversized table's intended content; the page now renders readable stacked metric cards at phone widths and retains the full sortable-width table on larger screens.
- [IMPLEMENTED — CI PENDING] Website appearance settings now persist a validated homepage section order (`editorial`, `collections-first`, `recent-first`) within the existing JSON setting. Legacy settings default to the original order; no migration is required. Browser coverage changes the order and asserts the public section sequence, and the isolated fixture marks one synthetic poem featured to make the workflow deterministic.
- Local validation for this follow-up: lint/typecheck, 118/118 unit tests, optimized build, and diff checks pass. CI `53234746827` also failed on the prior reader-theme revision at the already diagnosed 390px comparison overflow; the correction is in `ba27e6a` and is being validated by the newer runs. Production remains untouched.
- Follow-up commit `bc2c942` adds explicit browser assertions that narrow layouts show metric cards and hide the wide table. GitHub CI `53235495039` is validating this assertion; `53235418312` is validating the underlying homepage layout and phone-card implementation. `53234082907` and `53234746827` failed/are still running on older source where the 390px table overflow remained, so they do not validate the fix.
- CI `53235495039` confirms the mobile metric-card layout removes the comparison overflow, then exposed an E2E viewport sequencing issue: the same workflow kept its 390px viewport for the visitor screen while asserting a desktop-only table. The browser test now switches back to 1440px before checking table columns. Chromium fullscreen entry/Escape assertions are in commit `aee62d9`; CI `53235742535` is still running that earlier revision. The current follow-up has local lint/type/diff checks and awaits a fresh full CI matrix.
- Updated the public privacy explanation so email verification/password recovery are clearly SMTP-dependent while Google sign-in remains separately optional; the E2E browser flow checks the message. No runtime credentials or reader data are included.
- Visually inspected CI's 390px comparison screenshot at `/tmp/poems-ci-compare-fixed/chromium-poem-compare-390.png`: the mobile cards are readable, remain within the viewport, and present all recorded values; wide tables stay in desktop layouts.
- [IMPLEMENTED — CI PENDING] Added axe-core WCAG 2.2 AA automated browser scans for public home, poem, privacy, admin sign-in, dashboard, analytics, appearance settings, and writing studio. The protected checks use the existing isolated test admin fixture only. The added dependency passes `npm audit --audit-level=high`; local lint, typecheck, 118 unit tests and production build pass. Cross-browser axe findings will be reviewed and corrected in CI before marking this tested.
- Production deployment remains owner-run and is not part of this source goal.

## Change log for this assignment

- 2027-01-01: Refreshed this checklist against source tip `11f33aa`; production remains untouched.
- 2027-01-01: Implemented weekly mature-window retention cohorts and seeded isolated browser assertions (CI `53069532290`).
- 2027-01-01: Implemented aggregate CSV/XLSX/PDF downloads (CI `53070528845`), configurable protection settings (CI `53071675262`), Unicode writing counts (CI `53071892701`), owner-safe release checks (CI `53072507812`), private poem exports (CI `53072848861`), and anonymous appreciation/unlike (CI `53073412669`).
- 2027-01-01: Added accessible, interactive responsive daily page-view chart and table fallback; local lint, typecheck, 36 unit tests, and production build passed.
- 2027-01-01: Chart keyboard/table browser assertions passed CI `53149619632`.
- 2027-01-01: Added bounded session/visitor reference, source, browser, and device filters with 50-row pagination; browser checks passed CI `53150056205`.
- 2027-01-01: Added source implementation for poem-level inherit/custom protection overrides, audit logging, and isolated fixtures; additive migration and full CI are pending.
- 2027-01-01: CI `53150648759` failed on the existing random-route e2e expectation after adding published test-only override fixtures; expanded the test's allowed seeded slugs. This was test fixture coverage, not an application runtime failure.
- 2027-01-01: Added editor heading/highlight controls and document-outline navigation; 38 local unit tests, lint, typecheck, and build pass.
- 2027-01-01: Added consented, deduplicated protection interaction events and an independent event-logging switch; linked measured events to the engagement report and extended browser coverage. The editor CI failure was a test expectation for the cursor-active second paragraph, not an editor runtime error; corrected and rerunning checks.
- 2027-01-01: Protection events and editor fixes passed full CI `53152444923`; live watermark preview, event toggle round-trip, and detailed recent event rows are the next source-only checkpoint.
- 2027-01-01: Watermark preview and event-toggle browser checks passed full CI `53152774981`; added the dual-metric page-view/session analytics chart with archived counts.
- 2027-01-01: Dual-metric analytics chart, archived session aggregation, and the consented event detail table passed full CI `53153483729`; implemented exact Unicode editor find/replace and added unit/browser coverage.

- [x] Configurable public content-protection settings with authenticated save, audit record, scoped rendering, presets and validation tests (CI `53071675262`; production not deployed).
- [ ] Trusted Cloudflare ingress identity boundary and real IP/geolocation (BLOCKED pending safe isolated ingress boundary; forwarded headers must remain untrusted).

- 2027-01-01: CI `53163761893` confirmed the remaining mobile preview E2E blocker was hit testing through the expanded sticky toolbar; guestbook assertion was also affected by browser-project concurrency over shared CI fixtures. The browser flow now collapses the toolbar before scrolling, and CI serializes projects using that shared database. Added an excerpt-only, escaped `/feed.xml` feed and RSS discovery metadata; these changes await CI.
- 2027-01-01: CI `53164832829` passed source/database/build/audit checks but exposed the next compact-toolbar interaction and confirmed guestbook fixture races between browser projects. CI now invokes each project sequentially; the editor test reopens the toolbar before Find and Replace. Added the authenticated Poetry Cards studio, ten templates, safe local template parsing, and browser-local PNG/JPEG export; local checks pass, CI pending.
- 2027-01-01: CI `53166221145` verified the toolbar and browser-project sequencing fixes: three browser projects completed and the only failure was a strict-mode locator matching both the admin header and page heading. The test now selects `.admin-page-title h2`. Added database-backed runtime appearance controls and validation tests; next CI must validate both changes.

- 2027-01-01: Added audited public reader comment moderation as a new additive Prisma model/migration, pending-only submission API, approved-only display, no-email form, same-origin and size checks, one-minute browser-token throttling, and responsive owner moderation screen. Added E2E submission/approval coverage and corrected the compact-toolbar post-reload test. Local source validation passed; CI pending.

- 2027-01-01: Connected successful public poem link sharing to consent-gated `share_link` events and added separately counted likes/approved/pending comments to the admin engagement view. Local lint/typecheck/51 unit tests/build pass; CI pending.

- 2027-01-01: Added a bounded, administrator-only current-source ZIP archive with structured JSON, Markdown, manifest, timestamps and checksums; unit and route authorization coverage added. Local CI checks pending.

- CI review: `53161748061` browser failures were assertion/interaction stability issues, not build or migration failures. The mobile preview click now uses reduced-motion emulation and explicit scroll, the analytics disclosure test targets its native `<details>` element, and the comment assertion targets its own live region.

- CI `53161748061` E2E failures were isolated to selectors and mobile scroll actionability; the app build, typecheck, Prisma migration, unit suite, and dependency audit were successful. Fixes have not yet been CI confirmed.

- 2027-01-01: Added moderated public/private guestbook submissions without email or IP collection, public approved-only output, administrator queue and status actions, second additive migration, public/mobile navigation and cross-browser visibility test. Local build/lint/typecheck/52 unit tests/audit pass; CI pending.

- CI `53162685122` root-cause review: the failure screenshot showed an open mobile navigation menu carried into the 320px check; preview controls were below the editor and the test scrolled the parent section rather than the button. Current E2E closes the menu and scrolls the exact phone-preview button.

- 2027-01-01: Added the single owner-run release entry point with clean/current-main, exact commit CI, disk space, local source checks, and existing safe deploy handoff; documented that production is owner-operated. Shell syntax/CI verification pending.

- 2027-01-01: Added private browser-local saved poem links, saved-list management, slugs-only validation and tests; they do not create an analytics identifier. Local and cross-browser verification pending.


## Phase 7 — engagement and private contact (current batch)

- [IMPLEMENTED] Public contact form with same-origin validation, a strict request-byte limit, field validation, honeypot, and 60-second browser-token throttle. The token is random and only its one-way digest is stored. No SMTP is used.
- [IMPLEMENTED] Administrator-only private inbox with search, status filter, pagination, Toronto timestamps, and audited read/unread/archive/spam/delete actions. Message content and contact values are excluded from audit rows. Permanent delete has a confirmation dialog.
- [IMPLEMENTED] Additive `PrivateMessage` model and migration; public route has no read endpoint. Deletion is administrator-triggered and audited; automatic retention remains outstanding.
- [TESTED] Chromium CI verified cross-origin denial, public submission, administrator inbox review, and confirmed permanent deletion in run `53172064455`; the full latest source including mobile fixes, internal journey, and dashboard review counts is pending run `53172767099`.
- [TESTED] Owner-triggered permanent deletion with confirmation and content-free audit; automated retention is still TODO. SMTP configuration/replies and reader accounts remain TODO; media library work is tracked above.

## Latest checkpoint

- 2027-01-01: CI `53172767099` confirmed the prior book title/move selector fixes and failed on a count expectation after intentionally adding a second poem snapshot plus mobile appearance-select intrinsic width. The E2E now expects two entries and select/form children are width-bounded. Added read-only owner admin health/backup pages, heartbeat and verified-backup status handoff, and restricted app/scheduler runtime mounts. `npm run lint`, `typecheck`, 65 unit tests, shell checks, audit, and build pass; a dynamic filesystem tracing warning was fixed. Operations batch has not yet reached CI. Next: commit/push, verify CI, then resume reader accounts/media or other remaining source work.

- 2027-01-01: Browser follow-up found mobile Find/Replace controls covered by the expanded sticky toolbar. Opening Find/Replace now collapses the formatting group. Added authenticated global search over poem/collection labels, bounded no-store endpoint, keyboard shortcut, focus trap and collection search target; automated authorization and workflow assertions added.

- 2027-01-01: Added saved poem revision history (structured JSON and Markdown, admin attribution, stored checksum) to the private author archive with a 500-revision and 25 MiB source bound; added ZIP unit and browser assertions. Local checks pass; isolated CI pending.

- 2027-01-01: CI `53175419885` passed migration, lint, typecheck, unit, audit, and build and exercised browser source; it detected immediate post-resize stale bounds in the admin viewport assertion (the captured 375px screenshot itself fit). Added a two-animation-frame settle before measurement and pushed as a test correction.

## Checkpoint — 2027-01-01

- [IN PROGRESS] Corrected the three browser regressions reported by CI `53175775547`; local lint/typecheck/unit/build pass. Added an explicit regression assertion path for archive current source (revisions have focused unit coverage) and corrected mobile toolbar state in the browser scenario.
- [IN PROGRESS] CI run `53176112859` validates the preceding source tip; this local fix batch is ready for commit and will receive a new CI run after push.
- [TODO] Continue remaining Phase 3–10 source backlog after this CI checkpoint; production remains owner-deployed and is not part of this goal.
- [IMPLEMENTED] Added accessible, responsive horizontal breakdown charts for recorded device sessions, traffic sessions, and poem views. These use the existing filtered database rows, include text summaries for screen readers, and retain the detail table; no historical or synthetic data is generated. The source chart now has an E2E accessibility assertion. Local lint/typecheck, 65 unit tests, build, and diff checks pass; full browser CI pending.
- [IN PROGRESS] CI `53176620661` confirmed the mobile width and archive-source fixes and then found the next writer assertion expected the wrong Punjabi stanza. Superscript/subscript had correctly wrapped the replaced selected text (`ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਜੀ`); the browser assertions now check the selected content. Local lint/typecheck pass. Accessible chart batch `4671919` is pushed and Actions `53176976592` is running.
- [IMPLEMENTED] Per-poem protection overrides now include independently bounded watermark text, opacity and rotation, plus a poem-specific copy warning. The edit form shows a watermark preview and the public renderer consumes effective settings. Unit coverage checks custom values and rejects out-of-range overrides; Chromium E2E exercises save, public watermark, copy warning, disable, and inherit flows. Local lint/typecheck and 65 unit tests pass; cross-browser CI pending.
- [IN PROGRESS] The writer selection test now clicks the final verse and positions the caret before changing block style, making the expected Punjabi selection deterministic. The prior `674170a` Actions result still used the earlier expectation; rerun after this commit will validate the corrected path. Per-poem watermark changes are implemented locally with passing unit/type/lint checks and an E2E round-trip; pending CI.
- [IMPLEMENTED] Release deployment now includes a bounded outside-in public HTTPS health check and verifies the Poems backup timer enabled/active state before success. The release preflight confirms curl is available before any deployment changes. Shell syntax checks pass; this script has not been executed against production by design.
- [IN PROGRESS] The poem protection browser test now targets `.poem-notice` specifically because the reading page has more than one live status region. CI `53177871236` is still validating the prior source tip.


## Media library source checkpoint — 2027-01-01

- Added a bounded private-by-default media library, content-signature upload checks, authenticated delivery, audited public/private metadata, persistent host mount, and encrypted media snapshots with isolated safe restore validation. The follow-up now integrates structured Tiptap media images and guards public publication/privatization; media still has no delete/usage controls or image transformation.
- Fixed the mobile writing browser regression by closing the sticky tool panel and centering the final verse away from fixed navigation before interaction.
- Media checkpoint CI `53180586179` passed migration, lint, typecheck, 67 unit tests, audit, build, and the media browser flow, but exposed the mobile editor test’s extra close click. The corrected editor test and media insertion are in a new batch; local lint/typecheck and 68 unit tests pass, and the next cross-browser CI is pending. Production remains untouched.

- Follow-up source work inserts validated media-library images into Tiptap as structured nodes, renders sanitized internal media references with alt text/captions, requires public image access before publish/schedule/revision restore, and blocks privatization while a published/scheduled poem references the image. Unit and browser tests are added; local checks and CI are pending.

- Media/writer follow-up local validation: 68 unit tests pass including image-node URL sanitization and unsafe encrypted-tar link rejection; lint/typecheck/build/audit pass. Full CI is pending.

- Phase 3 follow-up: visitor profiles now paginate session history rather than silently showing only the newest 50; sessions with more than 100 pages disclose the bounded display. Previous-period page/session comparisons now merge archived totals, while unique-browser comparison is withheld when retention makes it incomplete. Added unit coverage for completeness and nonnegative aggregation; full CI is pending.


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


### Image transformation and cross-browser regression follow-up — 2027-01-01

- Added `sharp` decoding/re-encoding for uploads: metadata is stripped, EXIF orientation is applied, longest edge is bounded at 2400px, and recognized PNG/JPEG/WebP retain their format. Input pixel, upload-size, and storage quota limits remain enforced.
- Unit coverage verifies orientation and metadata removal, signature/decoder mismatch rejection, dimension bounds, and JPEG/WebP output. The browser flow now generates a valid image, verifies both submitted rich JSON and plain-text image companion fields, and rules out `/admin/poems/new` when asserting a saved draft. This fixes a loose regex that allowed the test to continue without proving persistence.
- Approved comment timestamps are now formatted on the server before crossing into the client component, preventing ICU-dependent server/browser text differences. A new cross-browser CI run will verify this.
- Local checks and follow-up CI remain pending. Production is unchanged and will be deployed by the owner.

- CI `53186447605` used the prior strict text expectation and reported the editor’s intentional trailing stanza newline after `[Image]`; local assertion now permits trailing whitespace and still requires exactly the image marker. The test also records the URL path with each uncaught browser error so any repeated hydration failure is attributed to its originating route.


### Accessible analytics breakdown interaction — 2027-01-01

- Breakdown bars are keyboard-focusable and operable with Enter/Space and touch/click. Focus or pointer selection updates a live readout, and an expandable accessible table exposes complete values alongside SVG labels.
- The browser workflow checks source chart semantics and keyboard readout behavior with seeded test events. This local follow-up awaits build and cross-browser CI.


## Current regression checkpoint — campaign reporting, SVG hydration, and writing layout

- [IN PROGRESS] Saved campaign entries now summarize retained consented session count, page views, and mean active seconds. Campaign aggregate queries are scoped to the displayed saved campaign keys so low-volume campaigns are not omitted by an unrelated top-group limit. Archived data caveat remains explicit because campaign-level details are not retained in archives.
- [TESTED] CI `53188004321` confirmed the React 19 SVG `<title>` hydration mismatch was removed: analytics browser workflow passed with chart group/bar accessible labels and no route hydration errors. One media test-only broad Edit heading locator remained and is now scoped to the page H1.
- [TESTED] The prior CI media test now targets the detail page H1 explicitly after media draft save, avoiding a false strict locator match with the editor preview heading.
- [TODO] Run full source validation and push this batch; confirm Chromium, Firefox, WebKit and runtime image CI. Continue with next incomplete source backlog after results.

- [IN PROGRESS] CI `53188829900` confirmed the spacing attributes render as browser-normalized `margin-block: 12px 24px`; browser tests now assert computed CSS instead of source style serialization. The same run exposed a duplicate `role=alert` because Next route-announcer also matched; media flow now targets `.form-error`. The editor spacing remains validated through renderer and exports, with rerun pending.

- [IN PROGRESS] Added explicit block writing direction (`auto`, `ltr`, `rtl`) for paragraphs and headings. The value is allowlisted in stored rich JSON and carried into public semantic `dir` attributes and Word/PDF exports. Unit and browser regression assertions are present; build/CI pending.

- [IN PROGRESS] Analytics PDF reports now add a real-data top-10 horizontal bar visualization for the selected count dimension before the aggregate table, with an explicit no-activity state and consented-aggregate caveat. Local unit/runtime export checks pass; CI remains pending.

- [IN PROGRESS] Expanded the font studio with 13 self-hosted Latin font families under SIL Open Font licenses and added all requested common/editorial/handwriting families to the typeface selector. Multilingual Noto scripts remain bundled. E2E checks a Lora mark; build/CI pending.
- [TESTED] CI `53189431788` passed Chromium writer and media flows after the earlier live-region fixes; Firefox then found the new font-select test did not preserve selection, plus one transient 320px geometry sample. The font dropdown now snapshots/restores the editor selection and the viewport check waits for two animation frames. The next feature change replaces rolling calendar labels with actual Toronto week/month/year boundaries and adds engagement action charts. Local lint/typecheck, 75 unit tests, and production build passed before latest selection adjustment; CI rerun pending.
- [IMPLEMENTED] Analytics “this/previous week, month, year” filters now use Toronto calendar boundaries instead of rolling 7/30/365-day approximations, with local-midnight conversion across DST. Unit tests cover the spring transition and period boundaries.
- [IN PROGRESS] CI `53190417525` tested the prior source and still failed the Firefox Lora range assertion; its analytics/report workflow, Chromium, and remaining Firefox cases passed. Selection preservation is implemented locally and needs the next cross-browser CI confirmation.
- [IN PROGRESS] CI `53191071366` still used the keyboard-selection version and failed Lora application in Firefox; its 320px screenshot showed no obvious visible clipping, but reported a 354px document width. The next browser test selects actual stanza text through the rendered range and reports the first overflowing elements in failure output for diagnosis. A format painter now has copy/apply controls and browser coverage; the cross-browser run for this current source is pending.
- [IN PROGRESS] CI `53191420673` passed migration/build and general Chromium coverage, then exposed stale E2E assumptions: the overview’s range label lives beside “Page activity,” and the direct-source count varies as CI fixtures exercise consent/session activity. Assertions now target the correct location and require a measured positive count rather than an exact fixture total. The writer flow stopped before reaching the font assertion; run `53191796786` is exercising the 7c50447 diagnostics.
- [IMPLEMENTED] Added a writing format painter that copies safe inline marks, typeface/size/colour/highlight, block spacing, direction, alignment, and indentation from the active editor selection and applies them to a new selection. E2E covers copying Lora formatting to another stanza; current unit/type/lint run is in progress.
- [IMPLEMENTED] Corrected the privacy notice to describe the implemented private contact inbox, the unavailable email-reply/reader-account features, and actual long-term aggregate retention. Added a browser assertion for the contact data description.
- [IN PROGRESS] CI `53192039081` passed analytics assertions and reached the writer workflow, where the heading format was applied to stanza one but the superscript test expected stanza two inside it. CI `53192828373` confirms H6 now targets the intended stanza; its final failure came from `Shift+Home` collapsing the prior selection after toolbar interactions, so the browser test now establishes an explicit range before superscript/subscript. Native dropdown selection restoration remains in the product code. The privacy correction is pushed as `e670258`; editor CI is rerunning.
- [IMPLEMENTED] Native editor selects now snapshot and restore the active text range before changing font, heading, line-spacing, paragraph spacing, or writing direction. This prevents toolbar focus from applying formatting to the wrong paragraph and makes selected text formatting consistent across browser controls. Local lint/typecheck/75 unit tests pass; CI will validate editor behavior.
- [TESTED] Corrected the upload form’s inaccurate metadata statement. Existing media unit tests create EXIF orientation metadata and verify it is absent from normalized image output; visible upload instructions now match that behavior.
- [IN PROGRESS] Reading progress now treats a page shorter than the viewport as fully visible and sends all crossed 25/50/75/100% milestones when one scroll event passes several thresholds. A pure helper has unit coverage; it remains explicitly labelled as a visibility estimate rather than proof of reading.
- [TESTED] Writing studio table support inserts and edits accessible tables, validates row/column/cell attributes within strict bounds, renders only semantic `table`/`th`/`td` markup, and preserves table content in text/PDF and Word exports. Full local lint/typecheck, 80 unit tests, build, and audit pass. CI run `53194357814` caught that its mobile E2E tried a table button while the intentionally collapsed toolbar was closed; the test now opens the toolbar before table/symbol/emoji checks. CI for the latest source is pending.
- [IMPLEMENTED] Individual poem analytics now has Toronto date filters, a daily trend chart, previous-period comparison, archive-aware view and active-time totals, retained-browser estimates, reading-funnel counts, consented share events, and separate actual likes/approved comments. The poem list links directly to reports. CI `53194741285` found its E2E label matched both the filter form and select; the test now targets `#poem-range` directly. Updated cross-browser CI is pending.
- [IN PROGRESS] Added local Unicode special-character and poetry-oriented emoji insertion menus to the writing editor, with keyboard-accessible labels, responsive small-screen panels, and cross-browser browser coverage. The browser test covers em dash and moon insertion and now opens the mobile toolbar before reaching those controls. Local lint/typecheck, 80 unit tests, build, and audit pass; CI is pending.
- [IN PROGRESS] Book projects now support audited chapter renaming and removal of a mistaken snapshot after explicit browser confirmation. Snapshot removal locks the project, reindexes the remaining chapter entries, updates project timestamps, and leaves the source poem untouched. The isolated Playwright workflow covers rename/remove while preserving another chapter snapshot; local lint/typecheck, 80 unit tests, build, and audit pass, with cross-browser CI pending.
- [IN PROGRESS] Author exports now search title and filter by status using server-side pagination (30 per page), with stable ordering and empty states; the browser test covers a filtered published-poem export. Lint, typecheck, all 80 unit tests, production build, and dependency audit pass locally; CI is pending.
- [IN PROGRESS] Added an additive AdminNotification model and transactional per-active-admin notices for new private messages, pending comments, and pending guestbook entries. Notice records hold generic text and an internal destination, never submission contents or contact details. Each admin can clear only their own notices; read notices are trimmed after 90 days by the existing worker. Unit tests cover fan-out/privacy and destination validation; E2E covers inbox notice display/read. Source checks and CI are pending.
- [IN PROGRESS] CI `53195657019` exposed an E2E label collision between the existing chapter title creation field and the new chapter rename field; the creation locator is now exact. The latest local schema validation, lint, typecheck, 82 unit tests, build, and dependency audit pass for notification/export/book work. CI run `53195910544` additionally showed the same stale chapter locator; new run pending.
- [IN PROGRESS] Notification E2E now also opens the inbox popover at a 390px viewport and asserts it stays within the screen. Updated lint and typecheck pass; a follow-up CI run is pending.
- [TESTED] CI `53193467981` passed all browser projects, including the corrected explicit-range superscript/subscript workflow and cross-browser writer font/toolbar assertions. Latest pushed source at that result was `a2c9956`.


### Appearance customization follow-up — 2027-01-01

- Added safe administrator preferences for the public editorial heading typeface and default poem line spacing. Values are enum/bounds validated before CSS variables are generated; existing appearance JSON receives safe default values without a database migration. Both light/dark previews update immediately, and the global public heading/poem styles consume saved values.
- Unit tests cover saved-value generation, older-record compatibility, and invalid CSS/font/spacing rejection. Chromium E2E covers live preview and save/reload. Local lint, typecheck, 83 unit tests, build, audit, and diff checks pass; browser/CI verification is pending.
- Corrected book chapter rename E2E to scope the duplicate button label to the edited chapter form after CI runs `53196529245`, `53196816182`, and `53197087199` exposed the duplicate-label issue.


### Analytics session filters — 2027-01-01

- Added server-side minimum page-view and minimum active-minute filters to the consented session table. Inputs are whole-number bounded and invalid query values are ignored; active minutes remain separate from elapsed duration. Pagination links preserve these filters.
- Added isolated browser coverage for filtering sessions with recorded page activity plus pure boundary tests for query parsing (empty, valid bounds, out-of-range, decimal, exponent, and hostile input). Local lint, typecheck, 84 unit tests, production build and whitespace checks pass. CI is pending; production is unchanged.


### Cross-browser regression follow-up — 2027-01-01

- CI `53197608284` passed the new appearance controls and chapter rename form interaction, then failed only at the pre-existing export E2E status selector due to the global “Backup status” nav label. The test now targets the exact export field name; awaiting the next CI browser run.


### Rich writing links — 2027-01-01

- Added a maintained Tiptap Link extension with automatic linking/paste linking disabled. The editor supports selected-text links to internal `/poems/slug` routes and HTTPS URLs only. The shared parser rejects unsafe protocols, credentials, malformed destinations, and unsupported attributes; public rendering adds `noopener noreferrer nofollow`.
- Added unit cases for safe internal link rendering and rejection of `javascript:`, HTTP, protocol-relative, mailto, and credential-bearing HTTPS values. Writer browser flow covers link application and rejected URL retention. Local lint, typecheck, 85 unit tests, build, dependency audit, and diff checks pass; GitHub Actions/browser tests are pending.


- Additional link-safety test confirms canonical HTTPS destinations render with safe link attributes; local lint, typecheck, 85 unit tests and whitespace checks pass. CI for this assertion is pending.


### Taxonomy editing follow-up — 2027-01-01

- Added audited category and tag metadata updates with bounded slug validation and cache revalidation; category edits preserve public relations, and tag edits preserve assignments. Browser coverage updates descriptions and a tag slug. Local lint, typecheck, 89 unit tests, and production build pass. The previous taxonomy commit is still running full CI; follow-up commit/CI pending.


### Production-image runtime regression — 2027-01-01

- Added `scripts/runtime-smoke.sh` and a CI step after image build. The check refuses anything except `POEMS_TEST_MODE=1` and database `poems_test`, runs the image read-only with no published host ports, validates the actual health endpoint and public route, Prisma/admin CLI dependencies, scheduled worker, and writable media tmpfs, then removes its container. Local shell/lint/type checks pass; Docker runtime result is pending GitHub Actions.

- CI `53204295596` and `53204711278` isolated browser-only selector assumptions (not migration/app failures); corrected and re-running the full browser matrix.

### Runtime renderer and report comparison follow-up — 2027-01-01

- `68e6e33` extends the production-image smoke test to resolve export/editor runtime modules and execute the sanitized rich renderer inside the read-only test image. CI is pending.
- Added equal-duration previous-window totals to CSV/XLSX/PDF page, poem, and source reports, combining retained records with their archived aggregate dimensions. Country comparison remains explicitly unavailable because country history is not archived. The report E2E checks exported comparison rows; local lint/typecheck and 97/97 unit tests pass. This source batch is uncommitted and awaits full CI.
- CI `53215038574` passed migrations/build and Chromium, then Firefox found the shared reader fixture sometimes already had the exact name the test wanted to save. The test now chooses a unique value per run instead of assuming a fixed starting name; current Actions run `53215268947` is progressing through the browser matrix for the pushed base.
- Next source batch adds an additive `SchedulerRun` table, 90-day bounded sanitized task history for publication/retention/reader cleanup, and a read-only recent-run table on System health. E2E expects actual scheduler history after CI’s isolated worker run; migration/browser/runtime validation is pending.
- Follow-on Phase 9 search work replaces three unindexed substring scans with a parameterized PostgreSQL `simple` text-search query and additive GIN expression index. The query repeats the public published/public visibility guard and selects only public result fields; E2E checks normal discovery and private-draft exclusion. Validation is pending CI.
- Phase 8 card templates now persist in a bounded shared `SiteSetting`, load across administrator browsers, and support audited save/delete behind admin plus same-origin checks. The API allowlists IDs, names, colors, fonts, and decorations, caps the library at 30 with a transaction lock, and does not store uploaded background photos. E2E covers auth, CSRF, invalid style rejection, create, export, and removal; validation is pending CI.
- CI `53216738701` rejected the initial FTS index expression because PostgreSQL does not consider `concat_ws` immutable. The index and query now use explicit `COALESCE` and string concatenation (immutable PostgreSQL operators) while keeping the exact expression aligned; run migrations again from a clean CI database.


### Public tag browsing — 2027-01-01

- Added public tag directory and paginated individual tag pages, plus navigation and sitemap entries. Queries are derived exclusively from currently public published poems; empty/nonexistent tag slugs do not reveal non-public content. E2E checks the seeded tag landing page, linked public poem, and sitemap. Local lint/typecheck, 89 unit tests, production build, and diff checks pass; full cross-browser CI is pending.


### Tag directory visual check — 2027-01-01

- Reused the established responsive poem-list layout for the new tag directory and added a 390px browser screenshot plus a no-overflow assertion. Local lint, typecheck, 89 unit tests, and production build pass. Cross-browser result is pending CI.

### Optional reader accounts — 2027-01-01

- [IMPLEMENTED] Added reader-only password accounts (separate from administrator auth), Argon2id password hashes, hashed single-use email verification and password-reset tokens, same-origin protected login/logout/reset/favourite/account-delete endpoints, opaque database-backed 30-day sessions, session revocation on reset, and self-service account deletion. Email flows fail closed and return generic responses when SMTP is not configured.
- [IMPLEMENTED] Added reader account/register/login/verify/reset pages, a public-poem-only private reading list with account isolation, and clear account deletion behavior. Added scheduler cleanup for expired sessions/tokens, old auth-throttle rows, and abandoned unverified accounts.
- [IMPLEMENTED] Added isolated synthetic reader fixtures and cross-browser coverage for same-origin enforcement, SMTP-off signup/reset behavior, login, favourite persistence, logout, and cross-account isolation. No real email is sent in tests.
- [IN PROGRESS] Local lint, typecheck, shell syntax and 90 unit tests pass; production build passed before the final SMTP validator hardening (which has lint/type/unit coverage). Validate the additive migration in CI and run the browser matrix before follow-up commit. Production deployment is out of scope and was not attempted.
- [BLOCKED] Email verification and reset delivery remain unverified until SMTP is configured in protected runtime settings. Optional OAuth and verified-email-change workflow are not implemented.
- CI `53208224061` passed migration, lint/typecheck, the new SMTP unit test, audit, build, and the new reader account E2E. It found one genuine layout regression: adding the ninth desktop navigation link made the public header overflow at 768px because the compact menu only activated below 640px. Moved the compact navigation breakpoint to 960px and added assertions at tablet/desktop widths. The run also timed out in the legacy WebKit writer test; its per-test budget is now 120 seconds. A fresh CI run is pending.
- [IN PROGRESS] Added one-level public comment replies with independent moderation, parent approval recheck under a row lock, hidden pending replies, audited approval, and a cascade-safe additive migration. E2E covers submit→pending→approve→public nested display. Local schema/type/unit checks are running; fresh CI pending.
- CI `53208825622` passed the complete cross-browser matrix and production-image runtime smoke after the tablet navigation fix. CI `53209394000` passed checks/build and reader-account coverage but exposed that the new reply E2E reused the same browser token within the existing one-minute throttle. The test now uses a second isolated browser context so the intended anti-abuse limit remains intact. A disposable-account cascade deletion E2E was also added; rerun pending.
- CI `53209947766` passed its build but found two stale browser expectations: `/random` legitimately selected a poem published by the prior workflow, and a reply assertion matched multiple retained synthetic comments. The random route already uses the public-published filter; its expected set now includes that published fixture, and the reply locator is scoped to the unique parent. CI `53210292137` passed the extended comment workflow across all three browsers plus the production-image smoke.
- Phase 3 follow-up extends previous-period comparison to measured poem views, active-reading seconds, and scroll completion estimates, merging retained records with anonymized daily totals. Unique visitor comparisons continue to be withheld when retention makes them incomplete. An isolated archive fixture and E2E assertion exercise a 67% prior-period completion estimate. Local lint, typecheck, 91 unit tests, shell checks, dependency audit, and production build pass; browser and image verification are pending Actions.
- Phase 7 adds self-service Unicode-safe reader display-name editing. The endpoint requires same-origin and an active verified reader session, accepts a bounded JSON body, and returns only the updated display name. E2E covers cross-origin denial, invalid control characters, successful save, and account separation. Local lint, typecheck, 91 unit tests, and production build pass; full browser CI is pending.


### Consent-gated session watermark follow-up — 2027-01-01

- [IMPLEMENTED] Added a default-off global and per-poem option to append the existing random session reference to the visible copyright watermark. A private no-store endpoint returns only that 12-character pseudonymous display reference after checking signed consent, signed visitor/session cookies, an active matching session, the public poem, effective poem protection settings, and non-admin status. It never returns database IDs or accepts identifiers from the request.
- [IMPLEMENTED] The public component retries only the bounded “consented visitor session is still being established” response, clears the reference as soon as consent is withdrawn, and never persists it in browser storage. The privacy notice and settings UI disclose the behavior and its opt-in condition.
- [TESTED] Added backward-compatibility/default-off unit coverage and browser coverage for pre-consent denial, default-off denial, enabled watermark display, and immediate withdrawal. Local lint, typecheck, 98 unit tests, shell checks, audit, and optimized production build pass. CI `53217387741` completed migrations, lint, typecheck, unit tests, audit, build, Chromium and Firefox successfully; WebKit reported a page-level `Load failed` while entering the existing editor workflow. The latest follow-up must rerun the browser matrix and production-image smoke.
- [IN PROGRESS] Continue the source-only Phase 3–10 backlog. Production deployment remains owner-run and is intentionally outside this goal.


### WebKit route-prefetch test isolation — 2027-01-01

- [IMPLEMENTED] CI trace for run `53217387741` showed a WebKit `Load failed` from an admin route request while the browser was navigating to another admin page. The existing browser test now ignores only a failed WebKit request to a same-origin non-current `/admin/` route; direct page navigations and all other request failures remain asserted. Local lint, TypeScript, and diff checks pass. A fresh Actions run is required to confirm the cross-browser matrix.
