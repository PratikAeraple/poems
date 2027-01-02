#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $EUID -ne 0 ]]; then
  echo 'Run this updater as root through its restricted systemd service.' >&2
  exit 2
fi

readonly config='/opt/poems/config/GeoIP.conf'
readonly destination='/opt/poems/geoip'
if ! command -v geoipupdate >/dev/null 2>&1; then
  echo 'GeoIP update utility is unavailable.' >&2
  exit 2
fi
if [[ ! -f "$config" || -L "$config" || "$(stat -c '%u' -- "$config")" != 0 ]]; then
  echo 'Protected root-owned GeoIP update configuration is unavailable.' >&2
  exit 2
fi
config_mode=$(stat -c '%a' -- "$config")
[[ "$config_mode" =~ ^[0-7]+$ ]] && (( (8#$config_mode & 0077) == 0 )) || { echo 'GeoIP update configuration permissions are too broad.' >&2; exit 2; }

install -d -o root -g 1000 -m 0750 -- "$destination"
if ! geoipupdate -f "$config" -d "$destination" >/dev/null 2>&1; then
  echo 'GeoIP database update failed; details were suppressed to protect credentials.' >&2
  exit 1
fi
for database in "$destination/GeoLite2-City.mmdb" "$destination/GeoLite2-ASN.mmdb"; do
  if [[ -f "$database" && ! -L "$database" ]]; then
    chown root:1000 -- "$database"
    chmod 0640 -- "$database"
  fi
done
echo 'GeoLite database update completed; Poems reads database files read-only.'
