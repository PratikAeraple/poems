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
  return <AdminShell title="Backup status" admin={admin}><div className="analytics-heading"><div><p className="eyebrow">System · read only</p><h2>Backups</h2><p>Encrypted database and media snapshots are verified on the host. This screen reads only a small status record.</p></div><Link className="button secondary" href="/admin/system/health">System health</Link></div>
    <section className="panel analytics-panel"><h3>Latest verified snapshot</h3>{backup ? <div className="analytics-list"><div className="analytics-list-row"><span>Status</span><strong>Verified</strong></div><div className="analytics-list-row"><span>Completed</span><strong>{date(new Date(backup.verifiedAt))} · Toronto</strong></div><div className="analytics-list-row"><span>Database archive</span><strong>{backup.file} · {size(backup.bytes)}</strong></div><div className="analytics-list-row"><span>Media archive</span><strong>{backup.mediaFile ? `${backup.mediaFile} · ${size(backup.mediaBytes ?? 0)}` : "Not recorded by this backup"}</strong></div><div className="analytics-list-row"><span>Verification</span><strong>Database decrypt authentication, PostgreSQL listing, and media decrypt/tar listing</strong></div></div> : <div className="analytics-empty"><strong>No verified status record is available</strong><span>This can mean source updates are not deployed or the host backup job has not published status metadata.</span></div>}</section>
    <section className="analytics-columns"><article className="panel analytics-panel"><h3>Schedule and retention</h3><ul className="health-scope-list"><li>Daily at 03:15 America/Toronto with up to 10 minutes randomized delay.</li><li>Retention: 7 daily, 4 weekly, and 6 monthly database and media archives.</li><li>Archive metadata is shown only after authenticated decryption and structural listing checks.</li></ul><p className="analytics-footnote">The application cannot read the next systemd trigger time. The host owner can inspect it with <code>systemctl list-timers poems-backup.timer</code>.</p></article><article className="panel analytics-panel"><h3>Manual host operation</h3><p>Start the existing backup service from the host terminal:</p><pre className="health-command"><code>sudo systemctl start poems-backup.service</code></pre><p>Use the documented isolated restore procedure with an absolute encrypted snapshot path. Never restore over production data during a verification run.</p></article></section>
  </AdminShell>;
}
