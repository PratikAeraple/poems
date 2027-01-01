import { stat } from "node:fs/promises";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { readFreshHeartbeat, readVerifiedBackupStatus } from "@/lib/operations-status";

export const dynamic = "force-dynamic";
const date = (value: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(value);
const size = (bytes: number) => bytes < 1_000_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${(bytes / 1_000_000_000).toFixed(2)} GB`;

export default async function SystemHealthPage() {
  const admin = await requireAdmin();
  let database: { connected: boolean; bytes: number | null } = { connected: false, bytes: null };
  let media: { assets: number; bytes: number } | null = null;
  try {
    const rows = await db.$queryRaw<{ bytes: bigint }[]>`SELECT pg_database_size(current_database())::bigint AS bytes`;
    database = { connected: true, bytes: Number(rows[0]?.bytes ?? 0) };
  } catch { /* report unavailable without exposing database details */ }
  try {
    const aggregate = await db.mediaAsset.aggregate({ _count: { _all: true }, _sum: { sizeBytes: true } });
    media = { assets: aggregate._count._all, bytes: aggregate._sum.sizeBytes ?? 0 };
  } catch { /* additive media migration may not be deployed yet */ }
  const [scheduler, backup] = await Promise.all([readFreshHeartbeat(), readVerifiedBackupStatus()]);
  let schedulerRuns: Array<{ id: string; task: string; outcome: string; startedAt: Date; finishedAt: Date; affectedCount: number | null; errorType: string | null }> = [];
  try { schedulerRuns = await db.schedulerRun.findMany({ orderBy: { finishedAt: "desc" }, take: 20 }); } catch { /* additive scheduler-history migration may not be present yet */ }
  let runtimeDirectoryReady = false;
  try { runtimeDirectoryReady = (await stat("/run/poems")).isDirectory(); } catch { /* optional before owner deployment */ }
  const revision = /^[a-f0-9]{7,40}$/.test(process.env.POEMS_RELEASE_REVISION ?? "") ? process.env.POEMS_RELEASE_REVISION : "Not recorded";
  return <AdminShell title="System health" admin={admin}>
    <div className="analytics-heading"><div><p className="eyebrow">Operations · read only</p><h2>System health</h2><p>Operational facts visible to the application. The dashboard cannot execute host commands or access backup contents.</p></div></div>
    <section className="analytics-metrics" aria-label="System health summary"><article className="analytics-metric"><div className="analytics-metric-top"><span>Application process</span><span className={`badge ${process.uptime() > 0 ? "badge-published" : "badge-archived"}`}>{process.uptime() > 0 ? "running" : "unknown"}</span></div><strong>{Math.floor(process.uptime() / 3600)}h {Math.floor(process.uptime() % 3600 / 60)}m</strong><small>Process uptime · release {revision}</small></article><article className="analytics-metric"><div className="analytics-metric-top"><span>Database</span><span className={`badge ${database.connected ? "badge-published" : "badge-archived"}`}>{database.connected ? "connected" : "unavailable"}</span></div><strong>{database.bytes === null ? "—" : size(database.bytes)}</strong><small>Current database size; no connection details shown</small></article><article className="analytics-metric"><div className="analytics-metric-top"><span>Media library</span><span className={`badge ${media ? "badge-published" : "badge-archived"}`}>{media ? "available" : "migration pending"}</span></div><strong>{media ? `${media.assets} files` : "—"}</strong><small>{media ? `${size(media.bytes)} recorded media bytes · application metadata only` : "No media metadata available"}</small></article><article className="analytics-metric"><div className="analytics-metric-top"><span>Scheduled worker</span><span className={`badge ${scheduler.healthy ? "badge-published" : "badge-archived"}`}>{scheduler.healthy ? "healthy" : "stale / unavailable"}</span></div><strong>{scheduler.lastSeenAt ? date(scheduler.lastSeenAt) : "—"}</strong><small>Heartbeat must be no older than 90 seconds</small></article></section>
    <section className="panel analytics-panel"><h3>Recent scheduled tasks</h3>{schedulerRuns.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Task</th><th>Result</th><th>Started · Toronto</th><th>Finished · Toronto</th><th>Records released</th><th>Sanitized error class</th></tr></thead><tbody>{schedulerRuns.map((run) => <tr key={run.id}><td>{run.task.replaceAll("_", " ")}</td><td><span className={`badge ${run.outcome === "success" ? "badge-published" : "badge-archived"}`}>{run.outcome}</span></td><td>{date(run.startedAt)}</td><td>{date(run.finishedAt)}</td><td>{run.affectedCount ?? "—"}</td><td>{run.errorType ?? "—"}</td></tr>)}</tbody></table></div> : <div className="analytics-empty"><strong>No scheduled task history is available</strong><span>{scheduler.healthy ? "The additive history migration may not be deployed yet, or no scheduled task has run." : "A task run will appear after the scheduler next completes a recorded operation."}</span></div>}<p className="analytics-footnote">Only task name, result, timestamps, affected count, and a sanitized error class are stored. Run history is automatically pruned after 90 days.</p></section>
    <section className="panel analytics-panel"><h3>Encrypted database backup</h3>{backup ? <div className="analytics-list"><div className="analytics-list-row"><span>Latest verified snapshot</span><strong>{date(new Date(backup.verifiedAt))}</strong></div><div className="analytics-list-row"><span>Archive</span><strong>{backup.file}</strong></div><div className="analytics-list-row"><span>Encrypted size</span><strong>{size(backup.bytes)}</strong></div><div className="analytics-list-row"><span>Verification</span><strong>Decryption and PostgreSQL archive structure checked</strong></div></div> : <div className="analytics-empty"><strong>{runtimeDirectoryReady ? "No backup status published" : "Host status directory is not mounted"}</strong><span>Backup contents and encryption keys stay outside the application. Deploy the source status integration before this panel can report a verified snapshot.</span></div>}<p className="analytics-footnote">The repository timer definition specifies daily 03:15 America/Toronto with up to 10 minutes randomized delay; confirm the actual host timer after deployment. Manual host command: <code>sudo systemctl start poems-backup.service</code>. This page does not invoke it.</p></section>
    <section className="panel analytics-panel"><h3>What this page can see</h3><ul className="health-scope-list"><li>Database reachability and size from a read-only query.</li><li>Scheduler heartbeat through a read-only runtime mount.</li><li>Sanitized backup verification metadata only; never the backup key or archive contents.</li><li>Release revision supplied by the owner-run release script.</li></ul></section>
  </AdminShell>;
}
