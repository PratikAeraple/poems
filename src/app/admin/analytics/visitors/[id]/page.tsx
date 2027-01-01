import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function VisitorProfile({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const visitor = await db.analyticsVisitor.findFirst({ where: { id, withdrawnAt: null }, include: { sessions: { orderBy: { startedAt: "desc" }, take: 50, include: { pages: { orderBy: { arrivedAt: "asc" }, take: 100 }, _count: { select: { pages: true } } } } } });
  if (!visitor) notFound();
  const totals = await db.analyticsSession.aggregate({ where: { visitorId: visitor.id }, _sum: { pageViews: true, activeSeconds: true }, _count: { _all: true } });
  const poemIds = [...new Set(visitor.sessions.flatMap((session) => session.pages.map((page) => page.poemId).filter((value): value is string => Boolean(value))))];
  const poems = poemIds.length ? await db.poem.findMany({ where: { id: { in: poemIds } }, select: { id: true, title: true, slug: true } }) : [];
  const titles = new Map(poems.map((poem) => [poem.id, poem.title]));
  const date = (value: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(value);
  return <AdminShell title={`Visitor ${visitor.reference}`} admin={admin}><div className="analytics-heading"><div><p className="eyebrow">Pseudonymous profile</p><h2>{visitor.reference}</h2><p>Optional analytics accepted {date(visitor.consentedAt)}. Browser and location details are approximate.</p></div><Link className="button secondary" href="/admin/analytics/visitors">All visitors</Link></div>
    <div className="analytics-metrics"><article className="analytics-metric"><span>Total sessions</span><strong>{totals._count._all}</strong><small>Recent 50 sessions shown below</small></article><article className="analytics-metric"><span>Page views</span><strong>{totals._sum.pageViews ?? 0}</strong><small>Retained recorded page opens</small></article><article className="analytics-metric"><span>Active time</span><strong>{Math.floor((totals._sum.activeSeconds ?? 0) / 60)}m {(totals._sum.activeSeconds ?? 0) % 60}s</strong><small>Visible and recently active; retained sessions</small></article><article className="analytics-metric"><span>Country</span><strong>{visitor.countryCode ?? "Unknown"}</strong><small>Approximate country code</small></article></div>
    <section className="panel analytics-panel"><h3>Device summary</h3><div className="analytics-list"><div className="analytics-list-row"><span>Device / browser / OS</span><strong>{[visitor.deviceType, visitor.browser, visitor.operatingSystem].filter(Boolean).join(" · ") || "Unknown"}</strong></div><div className="analytics-list-row"><span>Timezone</span><strong>{visitor.timezone ?? "Unknown"}</strong></div><div className="analytics-list-row"><span>First seen</span><strong>{date(visitor.firstSeenAt)}</strong></div><div className="analytics-list-row"><span>Last activity</span><strong>{date(visitor.lastSeenAt)}</strong></div></div></section>
    <section className="panel analytics-panel"><h3>Session history and page timeline</h3>{visitor.sessions.length ? visitor.sessions.map((session) => <article className="analytics-session" key={session.id}><header><Link className="text-link" href={`/admin/analytics/sessions/${session.id}`}>{session.reference}</Link><span>{date(session.startedAt)} · {session.source}</span></header><p>{session.pageViews} page views · {Math.floor(session.activeSeconds / 60)}m {session.activeSeconds % 60}s active · entry {session.entryPath}</p><ol>{session.pages.map((page) => <li key={page.id}><time>{date(page.arrivedAt)}</time><Link href={page.category === "poem" ? `/poems/${page.path.split("/").at(-1)}` : page.path}>{page.title}</Link><small>{page.category} · {Math.floor(page.activeSeconds / 60)}m {page.activeSeconds % 60}s active · {page.maxScrollPercent}% max scroll</small>{page.poemId && <small>Poem: {titles.get(page.poemId) ?? "Unavailable"}</small>}</li>)}</ol></article>) : <div className="analytics-empty"><strong>No sessions recorded</strong><span>This visitor has no recorded sessions.</span></div>}</section>
    <p className="analytics-footnote">No IP addresses, email addresses, exact location, or external browsing history are stored in this profile.</p>
  </AdminShell>;
}
