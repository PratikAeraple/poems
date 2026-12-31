import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function SessionProfile({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(); const { id } = await params;
  const session = await db.analyticsSession.findUnique({ where: { id }, include: { visitor: { select: { id: true, reference: true, countryCode: true } }, pages: { orderBy: { arrivedAt: "asc" }, take: 250 } } });
  if (!session) notFound();
  const fmt = (date: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(date);
  return <AdminShell title={`Session ${session.reference}`} admin={admin}><div className="analytics-heading"><div><p className="eyebrow">Session details</p><h2>{session.reference}</h2><p>Visitor <Link className="text-link" href={`/admin/analytics/visitors/${session.visitorId}`}>{session.visitor.reference}</Link> · {session.visitor.countryCode ?? "Unknown country"}</p></div><Link className="button secondary" href="/admin/analytics/sessions">All sessions</Link></div><section className="panel analytics-panel"><div className="analytics-list"><div className="analytics-list-row"><span>Started</span><strong>{fmt(session.startedAt)}</strong></div><div className="analytics-list-row"><span>Last active</span><strong>{fmt(session.lastActiveAt)}</strong></div><div className="analytics-list-row"><span>Elapsed</span><strong>{Math.floor((session.lastActiveAt.getTime() - session.startedAt.getTime()) / 60000)} minutes</strong></div><div className="analytics-list-row"><span>Active</span><strong>{Math.floor(session.activeSeconds / 60)}m {session.activeSeconds % 60}s</strong></div><div className="analytics-list-row"><span>Source</span><strong>{session.source}{session.referrerDomain ? ` · ${session.referrerDomain}` : ""}</strong></div><div className="analytics-list-row"><span>Entry / exit</span><strong>{session.entryPath} → {session.exitPath}</strong></div></div></section><section className="panel analytics-panel"><h3>Page timeline</h3><ol className="analytics-timeline">{session.pages.map((page) => <li key={page.id}><time>{fmt(page.arrivedAt)}</time><strong>{page.title}</strong><span>{page.path}</span><small>{page.activeSeconds}s active · {page.elapsedSeconds}s elapsed · {page.maxScrollPercent}% maximum scroll</small></li>)}</ol></section></AdminShell>;
}
