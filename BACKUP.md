# Database backup and recovery

## Current design

`scripts/backup-db.sh` makes an AES-256-GCM authenticated encrypted PostgreSQL custom-format snapshot from the live database stream. The host key is expected at `/opt/poems/config/backup.key` with mode `0600`; archive directories are `0700`. The service timer is scheduled daily at 03:15 America/Toronto. Retention keeps 7 daily, 4 weekly, and 6 monthly snapshot links. A full archive is decrypted to a protected temporary file, authenticated, and checked with `pg_restore --list` before completion.

This is an encrypted **same-host** copy and is not independent or off-site protection. The encryption key is currently kept on the same host in a separate protected file. Disk/server loss can destroy both. The owner-planned separate backup server is still needed for independent protection. There are no media files in the first release; add media snapshots before upload functionality is enabled.

## Commands

```sh
sudo systemctl start poems-backup.service
sudo systemctl status poems-backup.service
sudo systemctl list-timers poems-backup.timer
sudo /opt/poems/current/scripts/backup-db.sh
sudo /opt/poems/current/scripts/restore-db.sh /opt/poems/backups/daily/poems-<timestamp>.dump.enc
```

The restore helper decrypts and validates a snapshot, restores it into a uniquely named temporary database, verifies the schema can be queried, and drops that temporary database. It never targets the production DB. For a real recovery, stop the app, preserve the failed DB, create a separate target, restore there, verify before switching, and retain the old data for rollback.

Keep a separate recovery copy of `backup.key` before relying on these archives. Losing it makes the encrypted snapshots unrecoverable. Never put the key or archive in Git or a web directory.

After an archive authenticates and its PostgreSQL structure is listed successfully, the backup service atomically writes a small status record to `/opt/poems/run/backup-status.json`. The web container mounts `/run/poems` read-only and receives only this metadata. The record is not an archive, does not contain backup key material, and is not evidence of an isolated restore. The release workflow separately runs the isolated restore helper before reporting release success. The admin screen can show no status until the owner deploys this integration and a backup completes.
