# Changelog

## Current QA hardening
- Isolated browser-test fixtures by browser project and retry so retries cannot act on another run's collection.
- Waited for the admin visibility action to return its persisted state before validating the public hidden-collection 404.
- Added an explicit response status assertion for hidden collections in the cross-browser workflow.
- Local checks: lint, typecheck, 7 unit tests, production build, npm audit (0 vulnerabilities). CI for revision `8a6a3c6374156c239da956c93a97540c3a1a9349` is pending.

## 0.1.0 — Initial implementation
- Created an empty-by-default public literary site and a password + TOTP-protected owner writing workspace.
- Added PostgreSQL/Prisma models, draft/public state boundaries, revision checksums, security headers, Docker Compose isolation, CI, and encrypted database snapshot/isolated restore scripts.
- No real writing or visitor data is included. Production deployment remains pending.
