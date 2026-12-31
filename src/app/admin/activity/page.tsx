import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const filters = ["all", "admin", "poem", "collection", "site"] as const;
const labels: Record<string, string> = {
  "admin.login": "Signed in", "admin.initialize": "Initialized the first administrator", "admin.create": "Created an administrator",
  "admin.disable": "Disabled an administrator", "admin.restore": "Restored an administrator", "admin.role_change": "Changed an administrator role",
  "admin.password_reset": "Reset an administrator password", "admin.totp_reset": "Reset authenticator enrollment", "admin.full_reset": "Reset administrator credentials",
  "admin.sessions_revoke": "Revoked administrator sessions", "poem.publish": "Published a poem", "poem.schedule": "Scheduled a poem",
  "poem.create_draft": "Saved a draft", "poem.update_published": "Edited published writing", "poem.reschedule": "Changed a scheduled publication",
  "poem.update_draft": "Edited a draft", "poem.draft": "Moved writing to draft", "poem.archived": "Archived writing", "poem.trash": "Moved writing to trash",
  "collection.create": "Created a collection", "collection.show": "Made a collection public", "collection.hide": "Hid a collection", "collection.delete": "Deleted a collection",
  "site.branding_update": "Updated website identity",
};

function actionLabel(action: string) {
  return labels[action] ?? "Updated platform settings";
}

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ page?: string; type?: string }> }) {
  const [admin, query] = await Promise.all([requireAdmin(), searchParams]);
  const type = filters.includes(query.type as (typeof filters)[number]) ? query.type as (typeof filters)[number] : "all";
  const requestedPage = Math.min(10_000, Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1));
  const where = type === "all" ? {} : { action: { startsWith: type === "site" ? "site." : `${type}.` } };
  const total = await db.auditEvent.count({ where });
  const pages = Math.max(1, Math.ceil(total / 50));
  const page = Math.min(pages, requestedPage);
  const events = await db.auditEvent.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 50, take: 50, select: { id: true, action: true, resource: true, resourceId: true, actorKind: true, actorLabel: true, createdAt: true, admin: { select: { displayName: true } } } });
  return <AdminShell title="Activity log" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Accountability</p><h2>Activity log</h2><p>Successful administrator and publishing actions. Sensitive values and private writing are not displayed.</p></div></div>
    <section className="panel">
      <div className="panel-title-row"><h3>{total.toLocaleString()} recorded actions</h3><form className="activity-filter" method="get"><label htmlFor="activity-type">Filter</label><select id="activity-type" name="type" defaultValue={type}><option value="all">All activity</option><option value="admin">Administrator</option><option value="poem">Writing</option><option value="collection">Collections</option><option value="site">Website settings</option></select><button className="button secondary" type="submit">Apply</button></form></div>
      {events.length ? <div className="admin-table-wrap"><table className="admin-table activity-table"><thead><tr><th>Date and time · Toronto</th><th>Administrator</th><th>Action</th><th>Resource</th><th>Result</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td>{new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(event.createdAt)}</td><td>{event.admin?.displayName ?? event.actorLabel ?? (event.actorKind === "BOOTSTRAP" ? "Initial setup" : "System")}</td><td>{actionLabel(event.action)}</td><td>{event.resource}</td><td><span className="badge badge-published">Recorded</span></td></tr>)}</tbody></table></div> : <div className="panel-empty"><h3>No activity matches this filter.</h3><p>New successful administrative actions will appear here.</p></div>}
      <div className="activity-pagination"><span>Page {page} of {pages}</span><div>{page > 1 ? <Link className="button secondary" href={`/admin/activity?type=${type}&page=${page - 1}`}>Previous</Link> : null}{page < pages ? <Link className="button secondary" href={`/admin/activity?type=${type}&page=${page + 1}`}>Next</Link> : null}</div></div>
    </section>
  </AdminShell>;
}
