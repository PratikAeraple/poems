# Security

## Application boundaries

- Administrator login uses Argon2id password verification and six-digit TOTP. Opaque, random administrator sessions are stored as hashes in PostgreSQL, marked `HttpOnly`, `SameSite=Strict`, and `Secure` in production, and expire. Administrators are Owner or Developer/Super Administrator; mutation handlers check the active account and role on the server.
- TOTP seeds are encrypted at rest with AES-256-GCM. Keep `POEMS_TOTP_ENCRYPTION_KEY` in the root-owned runtime file with restrictive permissions. The application does not return it. Losing the key requires an attended administrator TOTP reset.
- Reader accounts are separate from administrator accounts. Reader APIs enforce verified/active account state and same-origin mutation checks. Public poem queries return only published public writing. Private media and administrator data require server authorization.
- Rich writing is parsed through a structured allowlist and rendered as escaped React output. Media uploads are validated by signature and decoded/re-encoded before storage. The application does not evaluate author-supplied HTML or JavaScript.
- CSP, frame denial, nosniff, referrer and permissions policies are configured. Administrator/API responses are private and non-cacheable where applicable.
- App and database containers have no published host ports; the database is on an internal Docker network. Containers run without root and the public app does not receive the Docker socket.
- Runtime config, production writing, visitor data, logs and backups must remain outside Git. Run `npm run security:scan` before release. It checks tracked paths plus high-confidence key/token/credential patterns and does not print matched values. This lightweight check can miss novel formats; continue reviewing staged diffs and use provider-side credential scanning.

## Analytics and privacy

- Optional visitor analytics starts only after explicit consent. Decline and withdrawal are available; withdrawal removes identifiable analytics detail. Admin traffic is excluded. The application does not collect typed content, clipboard data, keystrokes, camera/microphone input, external browsing history, or device fingerprints.
- Geolocation and IP collection are disabled because the shared Tunnel ingress does not yet establish a project-only trusted proxy boundary. Never trust `CF-Connecting-IP`, `CF-IPCountry`, or forwarded headers directly. Local GeoLite database status is not proof that a request origin is trusted.
- Detailed visitor records are retention-bounded; aggregate archives preserve only documented dimensions. Exports are aggregate-only and spreadsheet text is formula-neutralized. Verify the exact report labels before using a metric as a unique-person count.

## Operational guidance

- Do not include credentials, private writing, visitor exports, logs, database files, or backup archives in issues or repository content.
- Use `./scripts/release.sh` as the normal repository owner. It requires clean, current `main`, a successful exact-revision GitHub Actions run, local checks and a clean secret scan before it delegates the existing deployment script through sudo. Production deployment remains an attended owner operation.
- Browser copy/print restrictions and watermarks deter routine actions but cannot prevent operating-system screenshots, recordings, or extraction of publicly delivered text.
- Report a suspected vulnerability privately to the repository owner. Never test against unrelated services.
