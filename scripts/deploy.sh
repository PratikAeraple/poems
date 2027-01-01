#!/bin/bash
set -euo pipefail
umask 077
ROOT=/opt/poems
SOURCE=$(pwd -P)
if [[ $EUID -eq 0 ]]; then
  [[ -n "${SUDO_USER:-}" && "$SUDO_USER" != root ]] || { echo 'Run this through sudo from the normal repository owner account.' >&2; exit 1; }
  owner_git=(runuser -u "$SUDO_USER" -- git -C "$SOURCE")
else
  owner_git=(git -C "$SOURCE")
fi
REVISION=$("${owner_git[@]}" rev-parse HEAD)
[[ -z $("${owner_git[@]}" status --porcelain) ]] || { echo 'Refusing a dirty deployment checkout.' >&2; exit 1; }
[[ -f "$ROOT/config/compose.env" && -f "$ROOT/config/app.env" && -f "$ROOT/config/backup.key" ]] || { echo 'Host configuration is incomplete; run install-host.sh first.' >&2; exit 1; }
[[ -L "$ROOT/current" && -d "$ROOT/current" ]] || { echo 'Expected /opt/poems/current release symlink is missing.' >&2; exit 1; }
command -v curl >/dev/null 2>&1 || { echo 'curl is required for the post-deploy public HTTPS health check.' >&2; exit 1; }
docker network inspect brutehost-platform_tunnel_ingress >/dev/null || { echo 'Existing private Tunnel ingress network is unavailable.' >&2; exit 1; }

IMAGE="poems:$REVISION"
export POEMS_RELEASE_REVISION="$REVISION"
install -d -o root -g 1000 -m 0770 "$ROOT/run"
install -d -o 1000 -g 1000 -m 0750 "$ROOT/media"
RELEASE="$ROOT/releases/$REVISION"
COMPOSE_ENV="$ROOT/config/compose.env"
OLD_RELEASE=$(readlink -f "$ROOT/current")
OLD_IMAGE=$(docker inspect --format '{{.Config.Image}}' poems-app 2>/dev/null || true)

docker build --pull -t "$IMAGE" "$SOURCE"
export POEMS_IMAGE="$IMAGE"
docker compose --env-file "$COMPOSE_ENV" -f "$SOURCE/compose.yaml" config --quiet

if [[ ! -d "$RELEASE" ]]; then
  install -d -m 0755 "$RELEASE"
  tar -C "$SOURCE" --exclude=.git --exclude=node_modules --exclude=.next --exclude=.env --exclude='.env.*' --exclude=playwright-report --exclude=test-results -cf - . | tar -C "$RELEASE" -xf -
  chown -R root:root "$RELEASE"
fi

if docker container inspect poems-db >/dev/null 2>&1; then "$ROOT/current/scripts/backup-db.sh"; fi
tmp_link="$ROOT/.current-$REVISION"
rm -f "$tmp_link"
ln -s "$RELEASE" "$tmp_link"
mv -Tf "$tmp_link" "$ROOT/current"
COMPOSE_FILE="$ROOT/current/compose.yaml"

rollback_app() {
  if [[ -n "$OLD_RELEASE" && -d "$OLD_RELEASE" ]]; then
    rollback_link="$ROOT/.current-rollback"
    rm -f "$rollback_link"
    ln -s "$OLD_RELEASE" "$rollback_link"
    mv -Tf "$rollback_link" "$ROOT/current"
    if [[ -n "$OLD_IMAGE" ]]; then
      if grep -qE '^  scheduler:' "$OLD_RELEASE/compose.yaml"; then
        POEMS_IMAGE="$OLD_IMAGE" docker compose --env-file "$COMPOSE_ENV" -f "$OLD_RELEASE/compose.yaml" up -d --no-deps app scheduler || true
      else
        POEMS_IMAGE="$OLD_IMAGE" docker compose --env-file "$COMPOSE_ENV" -f "$OLD_RELEASE/compose.yaml" up -d --no-deps app || true
        docker stop poems-scheduler >/dev/null 2>&1 || true
      fi
    else
      docker compose --env-file "$COMPOSE_ENV" -f "$ROOT/current/compose.yaml" stop app scheduler >/dev/null 2>&1 || true
    fi
    echo 'Previous app release/image restored. Database migrations are additive; inspect migration history before retrying.' >&2
  fi
}

docker compose --env-file "$COMPOSE_ENV" -f "$COMPOSE_FILE" up -d db
for _ in $(seq 1 30); do
  health=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' poems-db 2>/dev/null || true)
  [[ "$health" == healthy ]] && break
  sleep 2
done
[[ "$(docker inspect --format '{{.State.Health.Status}}' poems-db)" == healthy ]] || { rollback_app; echo 'Database did not become healthy.' >&2; exit 1; }

if ! docker compose --env-file "$COMPOSE_ENV" -f "$COMPOSE_FILE" run --rm migrate; then
  rollback_app
  echo 'Migration failed; previous application image remains available.' >&2
  exit 1
fi
docker compose --env-file "$COMPOSE_ENV" -f "$COMPOSE_FILE" up -d --no-deps app scheduler
for _ in $(seq 1 30); do
  health=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' poems-app 2>/dev/null || true)
  [[ "$health" == healthy ]] && break
  sleep 2
done
if [[ "$(docker inspect --format '{{.State.Health.Status}}' poems-app 2>/dev/null || true)" != healthy ]]; then rollback_app; echo 'Application failed its internal DB-backed health check.' >&2; exit 1; fi
for _ in $(seq 1 10); do
  health=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' poems-scheduler 2>/dev/null || true)
  [[ "$health" == healthy ]] && break
  sleep 3
done
if [[ "$(docker inspect --format '{{.State.Health.Status}}' poems-scheduler 2>/dev/null || true)" != healthy ]]; then rollback_app; echo 'Scheduled publication worker failed its heartbeat check.' >&2; exit 1; fi

public_health_url=https://poems.brutehack.com/api/healthz
public_health_ok=0
for _ in $(seq 1 12); do
  if curl --fail --silent --show-error --connect-timeout 5 --max-time 12 "$public_health_url" >/dev/null 2>&1; then
    public_health_ok=1
    break
  fi
  sleep 5
done
if [[ "$public_health_ok" != 1 ]]; then
  rollback_app
  echo 'Public HTTPS health check failed after deployment; the previous app release was restored.' >&2
  exit 1
fi

"$ROOT/current/scripts/backup-db.sh"
latest_backup=$(find "$ROOT/backups/daily" -maxdepth 1 -type f -name 'poems-*.dump.enc' -printf '%T@ %p\n' | sort -nr | head -1 | cut -d' ' -f2-)
if [[ -z "$latest_backup" ]]; then rollback_app; echo 'No verified database backup was produced.' >&2; exit 1; fi
"$ROOT/current/scripts/restore-db.sh" "$latest_backup"
latest_media_backup=$(find "$ROOT/backups/media/daily" -maxdepth 1 -type f -name 'poems-media-*.tar.enc' -printf '%T@ %p\n' | sort -nr | head -1 | cut -d' ' -f2-)
if [[ -z "$latest_media_backup" ]]; then rollback_app; echo 'No verified media backup was produced.' >&2; exit 1; fi
media_restore_parent=$(mktemp -d "$ROOT/backups/.media-restore-check.XXXXXX")
if ! "$ROOT/current/scripts/restore-media.sh" "$latest_media_backup" "$media_restore_parent/restored"; then
  rm -rf -- "$media_restore_parent"
  rollback_app
  echo 'Encrypted media snapshot failed its isolated restore check.' >&2
  exit 1
fi
rm -rf -- "$media_restore_parent"
service_unit=/etc/systemd/system/poems-backup.service
if [[ ! -f "$service_unit" ]] || ! cmp -s "$ROOT/current/systemd/poems-backup.service" "$service_unit"; then
  if [[ -f "$service_unit" ]]; then cp -a "$service_unit" "$ROOT/config/poems-backup.service.previous"; chmod 0600 "$ROOT/config/poems-backup.service.previous"; fi
  install -m 0644 "$ROOT/current/systemd/poems-backup.service" "$service_unit"
  systemctl daemon-reload
fi
systemctl enable --now poems-backup.timer
systemctl is-enabled --quiet poems-backup.timer || { rollback_app; echo 'Poems backup timer is not enabled.' >&2; exit 1; }
systemctl is-active --quiet poems-backup.timer || { rollback_app; echo 'Poems backup timer is not active.' >&2; exit 1; }
systemctl list-timers --all poems-backup.timer
docker compose --env-file "$COMPOSE_ENV" -f "$COMPOSE_FILE" ps
printf 'Deployed source %s as %s; internal/public HTTPS health, scheduler, backup timer, and isolated database/media restores passed.\n' "$REVISION" "$IMAGE"
