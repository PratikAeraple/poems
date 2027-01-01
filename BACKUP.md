# Database backup and recovery

## Current design

`scripts/backup-db.sh` makes AES-256-GCM authenticated encrypted PostgreSQL custom-format and media-tar snapshots. The host key is expected at `/opt/poems/config/backup.key` with mode `0600`; archive directories are `0700`. The service timer is scheduled daily at 03:15 America/Toronto. Retention keeps 7 daily, 4 weekly, and 6 monthly snapshots for both database and media. Database archives are decrypted to a protected temporary file, authenticated, and checked with `pg_restore --list`; media archives are decrypted and checked with `tar -tf` before the status record is published.

These are encrypted **same-host** copies and are not independent or off-site protection. The encryption key is currently kept on the same host in a separate protected file. Disk/server loss can destroy both. A separate backup server is still needed for independent protection.

## Commands

```sh
sudo systemctl start poems-backup.service
sudo systemctl status poems-backup.service
sudo systemctl list-timers poems-backup.timer
sudo /opt/poems/current/scripts/backup-db.sh
sudo /opt/poems/current/scripts/restore-db.sh /opt/poems/backups/daily/poems-<timestamp>.dump.enc
sudo install -d -m 0700 /opt/poems/backups/restore-check
sudo /opt/poems/current/scripts/restore-media.sh /opt/poems/backups/media/daily/poems-media-<timestamp>.tar.enc /opt/poems/backups/restore-check/media
```

The restore helper decrypts and validates a snapshot, restores it into a uniquely named temporary database, verifies the schema can be queried, and drops that temporary database. It never targets the production DB. For a real recovery, stop the app, preserve the failed DB, create a separate target, restore there, verify before switching, and retain the old data for rollback.

The media restore helper requires a new absolute target path and refuses the configured live media directory, existing target directories, unsafe archive paths, symlinks/special entries, and archives exceeding the 2 GiB / 1,000 file application limits. It decrypts to protected temporary storage, validates every tar member before extraction, extracts into a staging directory, then moves that directory to the requested target. Run the command against an isolated restore-check directory first.

Keep a separate recovery copy of `backup.key` before relying on these archives. Losing it makes the encrypted snapshots unrecoverable. Never put the key or archive in Git or a web directory.

After both encrypted archives authenticate and their structures are listed successfully, the backup service atomically writes only sanitized names, UTC time, and byte counts to `/opt/poems/run/backup-status.json`. The web container mounts `/run/poems` read-only and receives only this metadata. The record is not an archive, does not contain backup key material, and is not evidence of an isolated restore. The release workflow runs both the isolated database restore helper and an isolated media restore before reporting release success. The media restore is extracted under a temporary, root-only directory within the backup tree and removed after validation.
