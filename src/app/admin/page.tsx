import Link from "next/link";
import { BookOpen, PenLine, ArrowUpRight, ShieldCheck, Library } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { AdminShell } from "@/components/admin-shell";
import { DashboardWidgets } from "@/components/dashboard-widgets";

export const dynamic = "force-dynamic";

export default async function AdminOverview() {
  const admin = await requireAdmin();
  const [published, drafts, scheduled, collections, recent, pendingComments, pendingGuestbook, unreadMessages] = await Promise.all([
    db.poem.count({ where: { status: "PUBLISHED" } }),
    db.poem.count({ where: { status: "DRAFT" } }),
    db.poem.count({ where: { status: "SCHEDULED" } }),
    db.collection.count(),
    db.poem.findMany({ orderBy: { updatedAt: "desc" }, take: 5, select: { id: true, title: true, slug: true, status: true, updatedAt: true } }),
    db.poemComment.count({ where: { status: "PENDING" } }),
    db.guestbookEntry.count({ where: { status: "PENDING" } }),
    db.privateMessage.count({ where: { status: "UNREAD" } }),
  ]);
  return <AdminShell title="Overview" admin={admin}>
    <div className="admin-greeting"><p className="eyebrow">Your writing room</p><h2>Good evening, {admin.displayName.split(" ")[0]}.</h2><p>A quiet place to write, revise, and decide what is ready to share.</p></div>
    <DashboardWidgets adminId={admin.id} widgets={[
    { id: "publishing", title: "Publishing overview", content: <section className="metric-grid" aria-label="Publishing overview">
      <div className="metric"><div className="metric-label">Published poems</div><div className="metric-value">{published}</div><div className="metric-note">Public and unlisted work</div></div>
      <div className="metric"><div className="metric-label">Drafts</div><div className="metric-value">{drafts}</div><div className="metric-note">Saved privately</div></div>
      <div className="metric"><div className="metric-label">Scheduled</div><div className="metric-value">{scheduled}</div><div className="metric-note">Waiting for publication</div></div>
      <div className="metric"><div className="metric-label">Collections</div><div className="metric-value">{collections}</div><div className="metric-note">Organized for public reading</div></div>
    </section> },
    { id: "review-queue", title: "Needs your attention", content: <section className="panel admin-review-queue"><div className="panel-title-row"><div><p className="eyebrow">Audience</p><h3>Needs your attention</h3></div><span>Current review queue</span></div><div className="analytics-list"><Link className="analytics-list-row" href="/admin/comments?status=PENDING"><span>Comments awaiting review</span><strong>{pendingComments}</strong></Link><Link className="analytics-list-row" href="/admin/guestbook?status=PENDING"><span>Guestbook entries awaiting review</span><strong>{pendingGuestbook}</strong></Link><Link className="analytics-list-row" href="/admin/messages?status=UNREAD"><span>Unread private messages</span><strong>{unreadMessages}</strong></Link></div></section> },
    { id: "recent-writing", title: "Recent writing", content: <section className="admin-two-col">
      <div className="panel"><div className="panel-title-row"><h3>Recent writing</h3><Link className="text-link" href="/admin/poems">All writing <ArrowUpRight aria-hidden /></Link></div>
        {recent.length ? <div className="admin-table-wrap"><table className="admin-table admin-recent-table"><thead><tr><th>Title</th><th>Status</th><th>Last edited</th></tr></thead><tbody>{recent.map((poem) => <tr key={poem.id}><td><Link className="text-link" href={`/admin/poems/${poem.id}`}>{poem.title}</Link></td><td>{poem.status.toLowerCase()}</td><td>{new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(poem.updatedAt)}</td></tr>)}</tbody></table></div> : <div className="panel-empty"><BookOpen aria-hidden /><p>Your writing list is empty. A saved draft stays private until you choose to publish it.</p><Link className="button" href="/admin/poems/new"><PenLine aria-hidden /> Write a poem</Link></div>}
      </div>
      <aside className="panel"><h3>Privacy by default</h3><p>Only published, public poems appear on the reader-facing site. Drafts, scheduled work, private notes, and administrator activity are kept out of public pages.</p><Link className="text-link" href="/admin/collections"><Library aria-hidden /> Organize collections <ArrowUpRight aria-hidden /></Link><div className="notice"><ShieldCheck aria-hidden /> Optional first-party analytics are recorded only after a visitor accepts. Administrator visits are excluded.</div></aside>
    </section> },
    ]} />
  </AdminShell>;
}
