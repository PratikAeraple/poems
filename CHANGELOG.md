# Changelog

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
