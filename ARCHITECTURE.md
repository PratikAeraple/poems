# Architecture

## Runtime

Cloudflare edge and the existing BruteHost Tunnel route to the private `brutehost-platform_tunnel_ingress` Docker network. `poems-app` serves Next.js on container port 3000; it has no host-published port. PostgreSQL and the scheduled-publication worker are attached only to an internal Compose database network. The app is not granted a Docker socket or arbitrary external network access.

## Data

PostgreSQL stores administrators, hashed session tokens, poems, revisions, settings, administrator audit records, anonymous per-browser poem appreciations (only after the reader presses the control), media metadata, and (after explicit reader consent) pseudonymous analytics visitors, sessions, page views, and scroll milestones. Media bytes live in the persistent host directory mounted only into the app; PNG, JPEG, and WebP uploads are signature-checked, bounded to 8 MiB each and a 2 GiB library, private by default, and only exposed publicly after an administrator changes the access setting. Both media and database archives are encrypted by the host backup job. Analytics cookies are signed with a domain-separated key derived from the existing TOTP encryption key. Consent withdrawal immediately deletes sessions, page history, and events and leaves a redacted 24-hour revocation tombstone so in-flight requests cannot recreate withdrawn analytics. Draft and non-public poem rows are filtered server-side from all public route queries. Revisions retain SHA-256 checksums and author/timestamps as operational history, not guaranteed legal proof. Authenticated author exports preserve the stored structured editor JSON and provide UTF-8 text/Markdown with a checksum of the plain-text body.

Book manuscript projects are separate from public collections. A project stores metadata plus chapter and writing-entry snapshots; source poem edits do not mutate a saved manuscript. Admin-only exports use reflowable EPUB, DOCX, print-sized PDF, Markdown, or text and private no-store responses.

## Authentication

Administrator enrollment is local CLI only. Passwords use Argon2id. TOTP seeds are encrypted using AES-256-GCM under a separate 32-byte environment key. A 256-bit random session token is sent only as a Secure (production), HttpOnly, SameSite=Strict `__Host-` cookie; only its SHA-256 digest is stored. Sessions expire after 12 hours and are revoked on CLI password reset. Mutations verify same-origin requests.

## Content policy

Only `PUBLISHED + PUBLIC + publishedAt <= now` rows can be read publicly. A separate database-only worker releases due scheduled pieces, marks sessions ended after 30 minutes idle, deletes withdrawn tombstones after 24 hours, and deletes detailed analytics history older than 90 days. Analytics excludes administrator routes, does not collect raw IP addresses, and only stores paths/telemetry after signed opt-in. The current live view and aggregate pages are server-authorized. City/ISP/IP geolocation and scheduled report delivery are not implemented. Reader comments and guestbook are moderated; the contact flow stores private messages for administrator review without SMTP. Reader accounts are not implemented. Detailed retention controls, Toronto-day aggregate archives, and bounded weekly 7/30-day consented return cohorts are implemented.

Global public poem protection is stored as the `content-protection` site-setting and loaded for each poem request. Restrictions are scoped to public poem content; browser deterrence cannot prevent operating-system capture or guarantee that delivered text cannot be extracted.

## Deployment boundary

The application and migration run in a non-root Node container with read-only root and temporary cache paths. PostgreSQL has no published port and uses a separate app role for schema/runtime access. Production secrets live under `/opt/poems/config` with restrictive permissions. Encrypted database and media snapshot source is provided; it is not off-host protection. Media restore validates the encrypted archive and rejects symlinks/special entries before extraction.
