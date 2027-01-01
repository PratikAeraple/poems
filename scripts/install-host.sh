#!/bin/bash
set -euo pipefail
umask 077

if [[ ${EUID:-$(id -u)} -ne 0 ]]; then echo 'Run with sudo from the source checkout.' >&2; exit 1; fi
SOURCE=$(pwd -P)
REVISION=$(git -C "$SOURCE" -c "safe.directory=$SOURCE" rev-parse HEAD)
[[ -n "$REVISION" && "$REVISION" != "0000000000000000000000000000000000000000" ]] || { echo 'A committed source revision is required.' >&2; exit 1; }
[[ -z $(git -C "$SOURCE" -c "safe.directory=$SOURCE" status --porcelain) ]] || { echo 'Refusing to stage an uncommitted or dirty checkout.' >&2; exit 1; }
[[ -f "$SOURCE/compose.yaml" && -f "$SOURCE/Dockerfile" && -f "$SOURCE/prisma/schema.prisma" ]] || { echo 'Source checkout is incomplete.' >&2; exit 1; }

ROOT=/opt/poems
RELEASE="$ROOT/releases/$REVISION"
install -d -m 0755 "$ROOT/releases"
install -d -o 999 -g 999 -m 0700 "$ROOT/data/postgres"
install -d -o 1000 -g 1000 -m 0750 "$ROOT/media"
install -d -o root -g 1000 -m 0770 "$ROOT/run"
install -d -m 0700 "$ROOT/backups/daily" "$ROOT/backups/weekly" "$ROOT/backups/monthly"
install -d -m 0700 "$ROOT/config"

if [[ -e "$RELEASE" ]]; then echo "Release directory already exists: $RELEASE" >&2; exit 1; fi
install -d -m 0755 "$RELEASE"
tar -C "$SOURCE" --exclude=.git --exclude=node_modules --exclude=.next --exclude=.env --exclude='.env.*' --exclude=playwright-report --exclude=test-results -cf - . | tar -C "$RELEASE" -xf -
chown -R root:root "$RELEASE"

if [[ ! -e "$ROOT/current" ]]; then ln -s "$RELEASE" "$ROOT/current"; else echo 'Existing /opt/poems/current found; refusing to replace it.' >&2; exit 1; fi

if [[ ! -f "$ROOT/config/compose.env" ]]; then
  db_password=$(openssl rand -hex 32)
  app_password=$(openssl rand -hex 32)
  printf 'POSTGRES_DB=poems\nPOSTGRES_USER=poems_owner\nPOSTGRES_PASSWORD=%s\nPOEMS_APP_USER=poems_app\nPOEMS_APP_PASSWORD=%s\nPOEMS_IMAGE=poems:%s\n' "$db_password" "$app_password" "${REVISION:0:12}" > "$ROOT/config/compose.env"
  chmod 0600 "$ROOT/config/compose.env"
fi
if [[ ! -f "$ROOT/config/app.env" ]]; then
  app_password=$(sed -n 's/^POEMS_APP_PASSWORD=//p' "$ROOT/config/compose.env")
  [[ "$app_password" =~ ^[a-f0-9]{64}$ ]] || { echo 'Existing application DB secret is not in the expected generated format; prepare app.env manually.' >&2; exit 1; }
  totp_key=$(openssl rand -base64 32 | tr -d '\n')
  printf 'NODE_ENV=production\nPUBLIC_BASE_URL=https://poems.brutehack.com\nDATABASE_URL=postgresql://poems_app:%s@poems-db:5432/poems?schema=public\nPOEMS_TOTP_ENCRYPTION_KEY=%s\nTZ=America/Toronto\n' "$app_password" "$totp_key" > "$ROOT/config/app.env"
  chmod 0600 "$ROOT/config/app.env"
fi
if [[ ! -f "$ROOT/config/backup.key" ]]; then openssl rand -hex 32 > "$ROOT/config/backup.key"; chmod 0600 "$ROOT/config/backup.key"; fi

install -m 0644 "$ROOT/current/systemd/poems-backup.service" /etc/systemd/system/poems-backup.service
install -m 0644 "$ROOT/current/systemd/poems-backup.timer" /etc/systemd/system/poems-backup.timer
systemctl daemon-reload
echo "Prepared source $REVISION under $RELEASE. The Compose stack is not started by this installer."
echo 'Generated credentials remain in /opt/poems/config with mode 0600; no values were printed.'
