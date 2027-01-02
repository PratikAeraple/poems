# Optional local GeoLite databases

Geographic analytics remains **disabled** until Poems has a verified project-only ingress boundary. Do not pass `CF-Connecting-IP`, `CF-IPCountry`, or arbitrary forwarded headers into `lookupApproximateGeography`. The current shared Tunnel ingress does not prove which workload supplied those headers. Installing a database alone never enables collection.

When the origin trust design has been separately verified, the application can read local MaxMind-compatible City and ASN `.mmdb` files. Compose mounts `/opt/poems/geoip` read-only at `/app/geoip` and sets the corresponding `POEMS_GEOLITE_CITY_DB` and `POEMS_GEOLITE_ASN_DB` paths. The admin Geography page reports only missing/present/stale/invalid file status and age; it does not display a host path, database contents, IP address, or lookup result. A file is considered stale after 45 days. The lookup helper returns approximate country/region/city/timezone and ASN/network organization only; it omits coordinates and never persists the input address.

## Optional host setup

1. Obtain a MaxMind GeoLite license under the owner’s account. Keep `AccountID` and `LicenseKey` only in `/opt/poems/config/GeoIP.conf`; never place them in Git, Compose, the application environment, logs, or this document.
2. Install the official `geoipupdate` utility from the vendor’s supported package source.
3. Create a database directory readable by the unprivileged `node` container (UID/GID 1000):

   ```sh
   sudo install -d -o root -g 1000 -m 0750 /opt/poems/geoip
   sudo install -o root -g root -m 0600 /path/to/GeoIP.conf /opt/poems/config/GeoIP.conf
   ```

4. Install and enable the project-scoped timer after reviewing the service and confirming the protected config exists:

   ```sh
   sudo install -o root -g root -m 0644 /opt/poems/current/systemd/poems-geolite-update.service /etc/systemd/system/
   sudo install -o root -g root -m 0644 /opt/poems/current/systemd/poems-geolite-update.timer /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now poems-geolite-update.timer
   sudo systemctl start poems-geolite-update.service
   sudo systemctl status poems-geolite-update.timer --no-pager
   ```

The updater suppresses `geoipupdate` output so credentials cannot enter journald, requires a root-owned configuration with no group/other permissions, and leaves the downloaded databases readable only to root and UID/GID 1000. It downloads only the configured databases. The service has a write exception limited to `/opt/poems/geoip`; it does not receive application/database access.

Even after database setup, the lookup remains unused by analytics ingestion until a separately reviewed origin component can prove the real client address at the application boundary. Synthetic callers must pass an explicitly verified address in isolated tests; request-supplied headers are never trusted. Do not set a flag or manually enable collection to bypass that requirement.
