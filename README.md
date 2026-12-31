# Poems — Words by Pratik

A self-hosted literary publishing platform for original writing by Pratik Aeraple. This repository contains application source only; production poems, database contents, environment files, backup archives, and visitor data never belong in Git.

**Public site:** `https://poems.brutehack.com` (deployment pending)
**Admin:** `https://poems.brutehack.com/admin` (deployment pending)

## Current product slice

- Editorial public homepage, poem archive, title/content search, random published piece, individual reading view, privacy and copyright pages, responsive mobile navigation.
- Empty-by-default publishing: no fictional poems or analytics are seeded in production.
- Password + TOTP administrator login, Argon2id password hashing, opaque database-backed sessions, login throttling, same-origin mutations, encrypted TOTP secret.
- Draft, publish, schedule, edit, archive, restore-to-draft, and move-to-trash flows; private draft previews; content revision history with SHA-256 checksums; owner-managed collections with public visibility controls.
- English, Hindi, Marathi, Urdu, Hinglish and other-language fields; original whitespace is retained.
- Responsive light/dark reader and admin shell, reduced-motion support, local assets, print notice and practical copy/context-menu deterrence for public poems.
- PostgreSQL, isolated Docker Compose service networks, a scheduled-publication worker, CI, local encrypted database snapshot scripts; the daily timer is enabled only after the initial backup and isolated restore succeed.

The platform is an incremental project. Reader accounts, comments, guestbook, messaging, consent-based analytics, geographic databases, book/card exports, complete settings UI, and production deployment are not yet implemented. The site does not claim otherwise. Browser protections deter ordinary actions but cannot stop screenshots or guarantee non-extraction of public content.

## Local development

Requirements: Node.js 24, npm 11, PostgreSQL 17.

```sh
npm ci
cp .env.example .env
# Set a local DATABASE_URL and a random 32-byte base64 POEMS_TOTP_ENCRYPTION_KEY.
npx prisma generate
npx prisma migrate deploy
npm run dev
```

For a local test database, run `npm run test:unit`, `npm run lint`, `npm run typecheck`, and `npm run build`. Browser tests use a separate disposable database named `poems_test`; never point the fixture script at production.

## Production

The project is designed for the existing private BruteHost Cloudflare Tunnel ingress network. Compose publishes no host ports. See [Deployment](DEPLOYMENT.md), [Security](SECURITY.md), and [Backups](BACKUP.md). Host installation and the public route are pending the final owner-side privileged deployment step; no production poems or credentials are included here.

## License and literary work

No open-source license is applied. The repository author retains rights in the code and any literary work. No unpublished writing is included.
