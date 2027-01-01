#!/bin/sh
set -eu
if [ "$#" -ne 2 ]; then echo 'Usage: restore-media.sh /absolute/path/to/poems-media-*.tar.enc /absolute/new/isolated/target' >&2; exit 2; fi
archive=$1
target=$2
case "$archive" in /*) ;; *) echo 'Archive path must be absolute' >&2; exit 2;; esac
case "$target" in /*) ;; *) echo 'Restore target must be absolute' >&2; exit 2;; esac
key_file=${POEMS_BACKUP_KEY_FILE:-/opt/poems/config/backup.key}
media_root=$(realpath -m "${POEMS_MEDIA_DIR:-/opt/poems/media}")
target=$(realpath -m "$target")
case "$target" in "$media_root"|"$media_root"/*) echo 'Refusing to restore into the live media directory' >&2; exit 2;; esac
test -f "$archive" && test -r "$archive" || { echo 'Media archive is missing or unreadable' >&2; exit 2; }
test -f "$key_file" && test "$(stat -c %a "$key_file")" = 600 || { echo 'Backup key missing or permissions are not 0600' >&2; exit 1; }
test ! -e "$target" || { echo 'Restore target must not already exist' >&2; exit 2; }
parent=$(dirname "$target")
test -d "$parent" || { echo 'Restore target parent directory must already exist' >&2; exit 2; }
tmp=$(mktemp /tmp/poems-media-restore.XXXXXX)
chmod 0600 "$tmp"
stage=$(mktemp -d "$parent/.poems-media-restore.XXXXXX")
cleanup() { rm -f "$tmp"; if [ -n "$stage" ] && [ -d "$stage" ]; then rm -rf -- "$stage"; fi; }
trap cleanup EXIT HUP INT TERM
node "$(dirname "$0")/backup-crypto.mjs" decrypt "$key_file" < "$archive" > "$tmp"
python3 "$(dirname "$0")/validate-media-tar.py" "$tmp"
tar -xf "$tmp" -C "$stage" --no-same-owner
unexpected=$(find "$stage" -mindepth 1 ! -type f ! -type d -print -quit)
test -z "$unexpected" || { echo 'Archive contains a non-regular media entry; refusing restore' >&2; exit 1; }
count=$(find "$stage" -type f | wc -l | tr -d ' ')
mv "$stage" "$target"
stage=''
printf 'Isolated media restore verified: %s files in %s\n' "$count" "$target"
