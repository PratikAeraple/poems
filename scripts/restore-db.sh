#!/bin/sh
set -eu

if [ "$#" -ne 1 ]; then echo "Usage: restore-db.sh /absolute/path/to/poems-UTC.dump" >&2; exit 2; fi
dump=$1
case "$dump" in /*) ;; *) echo "Backup path must be absolute" >&2; exit 2;; esac
test -f "$dump" && test -r "$dump" || { echo "Backup file is missing or unreadable" >&2; exit 2; }
compose_file=${POEMS_COMPOSE_FILE:-/opt/poems/current/compose.yaml}
env_file=${POEMS_COMPOSE_ENV:-/opt/poems/config/compose.env}
key_file=${POEMS_BACKUP_KEY_FILE:-/opt/poems/config/backup.key}
tmp=$(mktemp /opt/poems/backups/.restore.XXXXXX)
chmod 0600 "$tmp"
restore_db="poems_restore_$(openssl rand -hex 5)"
created=0
cleanup() {
  rm -f "$tmp"
  if [ "$created" = 1 ]; then docker compose --env-file "$env_file" -f "$compose_file" exec -T db sh -c 'dropdb -U "$POSTGRES_USER" --if-exists "$1"' sh "$restore_db" >/dev/null 2>&1 || true; fi
}
trap cleanup EXIT HUP INT TERM
test -f "$key_file" && test "$(stat -c %a "$key_file")" = 600 || { echo "Backup key missing or permissions are not 0600" >&2; exit 1; }
node "$(dirname "$0")/backup-crypto.mjs" decrypt "$key_file" < "$dump" > "$tmp"
docker compose --env-file "$env_file" -f "$compose_file" exec -T db pg_restore --list < "$tmp" >/dev/null
docker compose --env-file "$env_file" -f "$compose_file" exec -T db sh -c 'createdb -U "$POSTGRES_USER" "$1"' sh "$restore_db"
created=1
docker compose --env-file "$env_file" -f "$compose_file" exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" --no-owner --exit-on-error -d "$1"' sh "$restore_db" < "$tmp"
table_count=$(docker compose --env-file "$env_file" -f "$compose_file" exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$1" -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema=current_schema()"' sh "$restore_db" | tr -d '\r')
printf 'Isolated restore passed; restored public table count: %s. Temporary database will be removed.\n' "$table_count"
