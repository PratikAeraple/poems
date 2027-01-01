#!/bin/sh
set -eu

compose_file=${POEMS_COMPOSE_FILE:-/opt/poems/current/compose.yaml}
env_file=${POEMS_COMPOSE_ENV:-/opt/poems/config/compose.env}
backup_dir=${POEMS_BACKUP_DIR:-/opt/poems/backups}
key_file=${POEMS_BACKUP_KEY_FILE:-/opt/poems/config/backup.key}
status_dir=${POEMS_STATUS_DIR:-/opt/poems/run}
media_dir=${POEMS_MEDIA_DIR:-/opt/poems/media}
stamp=$(TZ=America/Toronto date +%Y%m%dT%H%M%S%z)
day=$(TZ=America/Toronto date +%Y-%m-%d)
week=$(TZ=America/Toronto date +%G-W%V)
month=$(TZ=America/Toronto date +%Y-%m)
umask 077
install -d -m 0700 "$backup_dir/daily" "$backup_dir/weekly" "$backup_dir/monthly"
install -d -m 0700 "$backup_dir/media/daily" "$backup_dir/media/weekly" "$backup_dir/media/monthly"
install -d -o 1000 -g 1000 -m 0750 "$media_dir"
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
media_tmp="$backup_dir/media/daily/.poems-media-$stamp.tar.enc.tmp"
media_plain=$(mktemp "$backup_dir/media/.verify.XXXXXX")
media_final="$backup_dir/media/daily/poems-media-$stamp.tar.enc"
trap 'rm -f "$tmp" "$plain" "$status_tmp" "$media_tmp" "$media_plain"' EXIT HUP INT TERM
tar -C "$media_dir" -cf - . | node "$(dirname "$0")/backup-crypto.mjs" encrypt "$key_file" > "$media_tmp"
test -s "$media_tmp"
node "$(dirname "$0")/backup-crypto.mjs" decrypt "$key_file" < "$media_tmp" > "$media_plain"
python3 "$(dirname "$0")/validate-media-tar.py" "$media_plain"
chmod 0600 "$media_tmp"
mv "$media_tmp" "$media_final"
media_bytes=$(stat -c %s "$media_final")
if [ "$(TZ=America/Toronto date +%u)" = 1 ]; then ln -f "$media_final" "$backup_dir/media/weekly/poems-media-weekly-$week.tar.enc"; fi
if [ "$(TZ=America/Toronto date +%d)" = 01 ]; then ln -f "$media_final" "$backup_dir/media/monthly/poems-media-monthly-$month.tar.enc"; fi
for rule in 'daily poems-media-*.tar.enc 7' 'weekly poems-media-weekly-*.tar.enc 4' 'monthly poems-media-monthly-*.tar.enc 6'; do
  set -- $rule; directory=$1; pattern=$2; keep=$3
  find "$backup_dir/media/$directory" -maxdepth 1 -type f -name "$pattern" -printf '%T@ %p\n' | sort -nr | tail -n "+$((keep + 1))" | cut -d' ' -f2- | while IFS= read -r old; do [ -n "$old" ] && rm -f -- "$old"; done
done
printf '{"status":"verified","verifiedAt":"%s","file":"%s","bytes":%s,"mediaFile":"%s","mediaBytes":%s}\n' "$verified_at" "$(basename "$final")" "$bytes" "$(basename "$media_final")" "$media_bytes" > "$status_tmp"
chmod 0640 "$status_tmp"
chgrp 1000 "$status_tmp"
mv -f "$status_tmp" "$status_dir/backup-status.json"
printf 'Encrypted backup created and authentication/pg_restore structure verified: %s (%s bytes)\n' "$final" "$bytes"
