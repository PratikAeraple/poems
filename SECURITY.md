# Security

- Admin access is a single local account, initialized through a terminal command. There is no signup route.
- Login requires Argon2id password verification and a six-digit TOTP. Login failures are throttled by normalized account identifier. Sessions are opaque, 256-bit random, hashed in PostgreSQL, HttpOnly, SameSite=Strict, Secure in production, and expire in 12 hours.
- TOTP seeds are encrypted at rest with AES-256-GCM. Keep `POEMS_TOTP_ENCRYPTION_KEY` in a root-owned 0600 runtime file. Loss means TOTP reset through the host CLI.
- Server actions verify authentication independently and mutation origins. Public routes query only published public content.
- CSP, frame denial, nosniff, referrer, permissions, and no-store API responses are configured. Admin metadata disallows indexing.
- Containers run non-root with no published app/database host port. PostgreSQL is private and the app's database role is not a superuser. Do not mount Docker socket in the app.
- Runtime config, production writing, admin material, visitor data, and backup archives are excluded from Git.
- No reader analytics, tracking cookies, geolocation, SMTP, comments, or contact collection is active in this first release.

Browser copy/print restrictions only deter ordinary actions and cannot stop screenshots or OS-level capture. Security questions should be reported privately to the repository owner; do not include live credentials or private writing in an issue.
