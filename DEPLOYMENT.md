# Deployment

## Current status

The host install/deploy scripts are prepared but production deployment has not run. `poems.brutehack.com` did not resolve during the initial read-only check. A deploy requires interactive `sudo`/Docker access, an inspected no-conflict exact Cloudflare route/DNS record, and a successful local image build. Do not claim the URL is live until those checks pass.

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

It builds an immutable source-tagged image, checks the existing Tunnel network, starts PostgreSQL, applies Prisma migrations, starts the app and scheduler, and verifies both the DB-backed app health and worker heartbeat. It creates an encrypted database snapshot, restores it to an isolated temporary database, and only then enables the daily systemd timer. It never changes the Cloudflare route.

Initialize the first administrator interactively in the app container:

```sh
sudo docker exec -it poems-app npm run admin:init
```

The password is hidden while typed. The TOTP URI is shown once in the terminal; enroll it in an authenticator and keep its recovery material secure. No default admin credentials are created.

Reset the password and TOTP seed (revokes all sessions):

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

Cloudflare Access is configured for the exact administrative path `poems.brutehack.com/admin*`, with the existing One-time PIN identity provider and an allow policy limited to the owner email. The public hostname and Tunnel route remain unpublished until the BruteHost origin is installed and verified healthy.
