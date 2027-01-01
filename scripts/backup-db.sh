#!/bin/sh
set -eu

compose_file=${POEMS_COMPOSE_FILE:-/opt/poems/current/compose.yaml}
env_file=${POEMS_COMPOSE_ENV:-/opt/poems/config/compose.env}
backup_dir=${POEMS_BACKUP_DIR:-/opt/poems/backups}
key_file=${POEMS_BACKUP_KEY_FILE:-/opt/poems/config/backup.key}
status_dir=${POEMS_STATUS_DIR:-/opt/poems/run}
stamp=$(TZ=America/Toronto date +%Y%m%dT%H%M%S%z)
day=$(TZ=America/Toronto date +%Y-%m-%d)
week=$(TZ=America/Toronto date +%G-W%V)
month=$(TZ=America/Toronto date +%Y-%m)
umask 077
install -d -m 0700 "$backup_dir/daily" "$backup_dir/weekly" "$backup_dir/monthly"
install -d -o root -g 1000 -m 0770 "$status_dir"
test -f "$key_file" && test "$(stat -c %a "$key_file")" = 600 || { echo "Backup key missing or permissions are not 0600" >&2; exit 1; }
tmp="$backup_dir/daily/.poems-$stamp.dump.enc.tmp"
status_tmp="$status_dir/.backup-status.$$.tmp"
final="$backup_dir/daily/poems-$stamp.dump.enc"
trap 'rm -f "$tmp" "$status_tmp"' EXIT HUP INT TERM
docker compose --env-file "$env_file" -f "$compose_file" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' | node "$(dirname "$0")/backup-crypto.mjs" encrypt "$key_file" > "$tmp"
test -s "$tmp"
plain=$(mktemp "$backup_dir/.verify.XXXXXX")
chmod 0600 "$plain"
trap 'rm -f "$tmp" "$plain" "$status_tmp"' EXIT HUP INT TERM
node "$(dirname "$0")/backup-crypto.mjs" decrypt "$key_file" < "$tmp" > "$plain"
docker compose --env-file "$env_file" -f "$compose_file" exec -T db pg_restore --list < "$plain" >/dev/null
chmod 0600 "$tmp"
mv "$tmp" "$final"
if [ "$(TZ=America/Toronto date +%u)" = 1 ]; then ln -f "$final" "$backup_dir/weekly/poems-weekly-$week.dump.enc"; fi
if [ "$(TZ=America/Toronto date +%d)" = 01 ]; then ln -f "$final" "$backup_dir/monthly/poems-monthly-$month.dump.enc"; fi
for rule in 'daily poems-*.dump.enc 7' 'weekly poems-weekly-*.dump.enc 4' 'monthly poems-monthly-*.dump.enc 6'; do
  set -- $rule; directory=$1; pattern=$2; keep=$3
  find "$backup_dir/$directory" -maxdepth 1 -type f -name "$pattern" -printf '%T@ %p\n' | sort -nr | tail -n "+$((keep + 1))" | cut -d' ' -f2- | while IFS= read -r old; do [ -n "$old" ] && rm -f -- "$old"; done
done
bytes=$(stat -c %s "$final")
verified_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)
printf '{"status":"verified","verifiedAt":"%s","file":"%s","bytes":%s}\n' "$verified_at" "$(basename "$final")" "$bytes" > "$status_tmp"
chmod 0640 "$status_tmp"
chgrp 1000 "$status_tmp"
mv -f "$status_tmp" "$status_dir/backup-status.json"
printf 'Encrypted backup created and authentication/pg_restore structure verified: %s (%s bytes)\n' "$final" "$bytes"
