import Link from "next/link";
import { Plus, FilePenLine } from "lucide-react";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function AdminPoems() {
  const admin = await requireAdmin();
  const poems = await db.poem.findMany({ orderBy: { updatedAt: "desc" }, select: { id: true, title: true, slug: true, status: true, language: true, updatedAt: true } });
  return <AdminShell title="Writing" admin={admin}><div className="admin-page-title"><div><p className="eyebrow">Content</p><h2>Poems & writing</h2><p>Draft privately, then publish when a piece is ready.</p></div><Link className="button" href="/admin/poems/new"><Plus aria-hidden /> New writing</Link></div>
    <section className="panel"><div className="panel-title-row"><h3>All writing</h3><span className="field-hint">{poems.length} {poems.length === 1 ? "piece" : "pieces"}</span></div>
      {poems.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Title</th><th>Status</th><th>Language</th><th>Last edited</th><th>Analytics</th></tr></thead><tbody>{poems.map((poem) => <tr key={poem.id}><td><Link className="text-link" href={`/admin/poems/${poem.id}`}><FilePenLine aria-hidden />{poem.title}</Link><small className="table-slug">/{poem.slug}</small></td><td><span className={`badge badge-${poem.status.toLowerCase()}`}>{poem.status.toLowerCase()}</span></td><td>{poem.language}</td><td>{new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(poem.updatedAt)}</td><td>{poem.status === "PUBLISHED" ? <Link className="text-link" href={`/admin/analytics/poems/${poem.id}`}>Analytics</Link> : <span className="field-hint">Available after publish</span>}</td></tr>)}</tbody></table></div> : <div className="panel-empty"><FilePenLine aria-hidden /><h3>A blank page, when you’re ready.</h3><p>Create a draft, keep its original line breaks, and publish it when you choose.</p><Link className="button" href="/admin/poems/new"><Plus aria-hidden /> Write a poem</Link></div>}
    </section>
  </AdminShell>;
}
