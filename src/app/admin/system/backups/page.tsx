import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { readVerifiedBackupStatus } from "@/lib/operations-status";

export const dynamic = "force-dynamic";
const date = (value: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(value);
const size = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;
export default async function BackupStatusPage() {
  const admin = await requireAdmin();
  const backup = await readVerifiedBackupStatus();
  return <AdminShell title="Backup status" admin={admin}><div className="analytics-heading"><div><p className="eyebrow">System · read only</p><h2>Database backups</h2><p>Snapshots are encrypted on the host. This screen only reads a small status record and cannot launch host commands.</p></div><Link className="button secondary" href="/admin/system/health">System health</Link></div>
    <section className="panel analytics-panel"><h3>Latest verified snapshot</h3>{backup ? <div className="analytics-list"><div className="analytics-list-row"><span>Status</span><strong>Verified</strong></div><div className="analytics-list-row"><span>Completed</span><strong>{date(new Date(backup.verifiedAt))}</strong></div><div className="analytics-list-row"><span>File</span><strong>{backup.file}</strong></div><div className="analytics-list-row"><span>Encrypted size</span><strong>{size(backup.bytes)}</strong></div><div className="analytics-list-row"><span>Check performed</span><strong>Decrypt authentication and PostgreSQL archive listing</strong></div></div> : <div className="analytics-empty"><strong>No verified status record is available</strong><span>This can mean the source has not yet been deployed, or the host backup job has not published status metadata.</span></div>}</section>
    <section className="analytics-columns"><article className="panel analytics-panel"><h3>Schedule and retention</h3><ul className="health-scope-list"><li>Repository timer definition: daily at 03:15 America/Toronto with up to 10 minutes randomized delay. Confirm the actual host timer after owner deployment.</li><li>Retention: 7 daily, 4 weekly, and 6 monthly encrypted database archives.</li><li>The current snapshot covers PostgreSQL. Media file backup is not yet included.</li></ul><p className="analytics-footnote">The application cannot see the next systemd trigger time. The host owner can inspect it with <code>systemctl list-timers poems-backup.timer</code>.</p></article><article className="panel analytics-panel"><h3>Manual host operation</h3><p>Start the existing backup service from the host terminal:</p><pre className="health-command"><code>sudo systemctl start poems-backup.service</code></pre><p>To check the service result, use <code>systemctl status poems-backup.service</code>. For isolated database restore validation, use the existing restore script with one absolute encrypted snapshot path. It creates and removes a temporary database; it does not overwrite the live database.</p></article></section>
  </AdminShell>;
}
