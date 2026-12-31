# Architecture

## Runtime

Cloudflare edge and the existing BruteHost Tunnel route to the private `brutehost-platform_tunnel_ingress` Docker network. `poems-app` serves Next.js on container port 3000; it has no host-published port. PostgreSQL and the scheduled-publication worker are attached only to an internal Compose database network. The app is not granted a Docker socket or arbitrary external network access.

## Data

PostgreSQL stores one initial administrator, hashed session tokens, poems, revisions, settings, and administrator audit records. Draft and non-public poem rows are filtered server-side from all public route queries. Revisions retain SHA-256 checksums and author/timestamps as operational history, not guaranteed legal proof.

## Authentication

Administrator enrollment is local CLI only. Passwords use Argon2id. TOTP seeds are encrypted using AES-256-GCM under a separate 32-byte environment key. A 256-bit random session token is sent only as a Secure (production), HttpOnly, SameSite=Strict `__Host-` cookie; only its SHA-256 digest is stored. Sessions expire after 12 hours and are revoked on CLI password reset. Mutations verify same-origin requests.

## Content policy

The public site has no poems until the owner publishes one. Only `PUBLISHED + PUBLIC + publishedAt <= now` rows can be read publicly. A separate database-only worker releases due scheduled pieces and reports health through a private temporary heartbeat. Privacy-first launch has no optional visitor analytics, reader accounts, comments, contact, or guestbook collection.

## Deployment boundary

The application and migration run in a non-root Node container with read-only root and temporary cache paths. PostgreSQL has no published port and uses a separate app role for schema/runtime access. Production secrets live under `/opt/poems/config` with restrictive permissions. A local encrypted DB snapshot system is provided; it is not off-host protection.
