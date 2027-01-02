# Deployment

## Current status

The existing production install is under `/opt/poems/current` and uses the existing `poems-app`, `poems-db`, and `poems-scheduler` services and existing Tunnel network. A current outside-in check returned HTTPS 200 at the public site and a healthy `/api/healthz`; `/admin` redirected to Cloudflare Access. This does not verify the installed container revision or database migration history. Deployment and production database checks require interactive host sudo/Docker access.

## Host install

From the clean committed source checkout on BruteHost:

```sh
cd /home/pratikaeraple/projects/poems
sudo ./scripts/install-host.sh
```

The script creates a versioned source copy under `/opt/poems/releases`, `/opt/poems/current`, protected runtime config, an encrypted-backup key, and installs the daily systemd timer unit without enabling it yet. It refuses dirty source, an existing release path, or an existing `/opt/poems/current`; it does not remove existing project data. It does not add Cloudflare DNS/Tunnel rules.

## First deployment

```sh
cd /home/pratikaeraple/projects/poems
sudo ./scripts/deploy.sh
```

It checks Git status and revision as the normal checkout owner (even when invoked through sudo), builds an immutable source-tagged image, checks the existing Tunnel network, starts PostgreSQL, applies Prisma migrations, starts the app and scheduler, and verifies both the DB-backed app health and worker heartbeat. It creates an encrypted database snapshot, restores it to an isolated temporary database, and only then enables the daily systemd timer. It never changes the Cloudflare route.

If a database has no administrator, initialize the first Owner interactively in the app container:

```sh
sudo docker exec -it poems-app npm run admin:init
```

The password is hidden while typed. The TOTP URI is shown once in the terminal; enroll it in an authenticator and keep its recovery material secure. No default admin credentials are created.

Create a separate administrator (choose OWNER or DEVELOPER) without changing existing accounts:

```sh
sudo docker exec -it poems-app npm run admin:create
```

The operator must identify their active administrator account for the audit record. The new account must enter and confirm its own password, enroll a separate authenticator, and verify its first six-digit code before the transaction creates the account. The setup QR and manual secret are shown once in that terminal only.

List accounts without secrets:

```sh
sudo docker exec -it poems-app npm run admin:list
```

Other commands: `admin:disable`, `admin:role`, `admin:password-reset`, `admin:totp-reset`, `admin:revoke-sessions`. Each sensitive interactive command records the active operator account. Password reset preserves TOTP; TOTP reset preserves the password; both revoke sessions. `admin:reset` intentionally resets both.

Reset the password and TOTP seed together (revokes all sessions):

```sh
sudo docker exec -it poems-app npm run admin:reset
```

## Operations

```sh
sudo docker compose --env-file /opt/poems/config/compose.env -f /opt/poems/current/compose.yaml ps
sudo docker compose --env-file /opt/poems/config/compose.env -f /opt/poems/current/compose.yaml logs --tail=100 app db scheduler
sudo docker compose --env-file /opt/poems/config/compose.env -f /opt/poems/current/compose.yaml restart app
sudo systemctl status poems-backup.timer poems-backup.service
```

No GitHub Actions job has server credentials or production deployment access. CI builds/tests only. Rollback procedure is documented in [Backups](BACKUP.md); schema migrations may require a coordinated reverse migration and are not automatically rolled back.

Cloudflare Access protects the administrative hostname/path with the existing One-time PIN configuration. Preserve that existing boundary and Tunnel route during app-only updates. Verify current Access policy and the route in Cloudflare before infrastructure changes; never create a replacement Tunnel.

## Optional reader Google sign-in

To enable the optional reader sign-in button, create a Google OAuth **Web application** client and add the exact authorized redirect URI `https://poems.brutehack.com/api/readers/google/callback`. Put `POEMS_GOOGLE_CLIENT_ID` and `POEMS_GOOGLE_CLIENT_SECRET` only in the protected app runtime environment at `/opt/poems/config/app.env`, then perform the normal owner-run release. Do not put these values in the repository, command line, or a browser-visible variable. With either value absent or the public origin invalid, the button stays hidden and OAuth start returns unavailable. The callback uses one-time state plus PKCE S256, HTTPS-only Google endpoints, bounded response parsing/timeouts, and requires Google's verified email. It refuses to automatically link a Google identity to an existing password account by email; the reader uses the existing password sign-in for that account. No SMTP is needed for Google-verified new accounts.

## Single owner-run release command

From the clean, pushed `main` checkout on BruteHost, run this as `pratikaeraple`:

```sh
cd /home/pratikaeraple/projects/poems
./scripts/release.sh
```

The script refuses a root shell, dirty/non-main/stale checkout, missing local dependencies/config files, low `/opt` free space, and a missing or non-success Actions run for the exact commit. It runs lint, TypeScript, unit tests, a production build, and dependency audit before handing off to the existing `sudo scripts/deploy.sh` backup/migration/health/isolated-restore workflow. It does not alter production during its preflight and never discards Git changes. If it stops, it reports the failed preflight without proceeding to deployment. Production deployment remains an owner-run action.

## Runtime status handoff

The release script prepares `/opt/poems/run` for small operational status files. The scheduler writes a heartbeat there; the app receives this directory read-only. The host backup service atomically writes only `backup-status.json` after encrypted snapshot authentication and archive listing succeed. It contains a UTC verification timestamp, a validated encrypted archive basename, and byte count. It never includes a key or database content. The deployed app reports the release revision through `POEMS_RELEASE_REVISION`. The admin health screens show these facts, not a shell/host control surface.

The deployment step also polls the public `https://poems.brutehack.com/api/healthz` endpoint after internal app and scheduler checks. If public HTTPS remains unhealthy after the bounded retry window, it restores the previous application release/image. After backup timer installation it verifies that the project timer is both enabled and active before reporting success. This source change is not a production verification; the owner-run release performs those checks when deployed. The release also creates fresh encrypted database and media snapshots, checks both archives, and restores each to an isolated temporary destination before reporting success. These checks do not replace production verification by the owner.

Administrator email notifications use the existing protected `POEMS_SMTP_*` runtime settings and are opt-in separately for each administrator in **Website settings → Email notifications**. With valid SMTP settings, the scheduler sends only generic notice text and an `/admin` link; the queue never includes reader message or form details. Delivery attempts are bounded and stored without credential values. SMTP status failures record only a sanitized error class; the outbox has at-least-once delivery semantics if a process stops after SMTP accepts a message but before the database records success.
