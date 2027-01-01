import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function VisitorProfile({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const admin = await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const pageNumber = Math.max(1, Math.min(10_000, Number.parseInt(query.page ?? "1", 10) || 1));
  const visitor = await db.analyticsVisitor.findFirst({ where: { id, withdrawnAt: null }, select: { id: true, reference: true, consentedAt: true, countryCode: true, deviceType: true, browser: true, operatingSystem: true, timezone: true, firstSeenAt: true, lastSeenAt: true } });
  if (!visitor) notFound();
  const sessionWhere = { visitorId: visitor.id };
  const [totals, sessions, sessionTotal] = await Promise.all([
    db.analyticsSession.aggregate({ where: sessionWhere, _sum: { pageViews: true, activeSeconds: true }, _count: { _all: true } }),
    db.analyticsSession.findMany({ where: sessionWhere, orderBy: { startedAt: "desc" }, take: 25, skip: (pageNumber - 1) * 25, include: { pages: { orderBy: { arrivedAt: "asc" }, take: 100 }, _count: { select: { pages: true } } } }),
    db.analyticsSession.count({ where: sessionWhere }),
  ]);
  const poemIds = [...new Set(sessions.flatMap((session) => session.pages.map((page) => page.poemId).filter((value): value is string => Boolean(value))))];
  const poems = poemIds.length ? await db.poem.findMany({ where: { id: { in: poemIds } }, select: { id: true, title: true, slug: true } }) : [];
  const titles = new Map(poems.map((poem) => [poem.id, poem.title]));
  const date = (value: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(value);
  return <AdminShell title={`Visitor ${visitor.reference}`} admin={admin}><div className="analytics-heading"><div><p className="eyebrow">Pseudonymous profile</p><h2>{visitor.reference}</h2><p>Optional analytics accepted {date(visitor.consentedAt)}. Browser and location details are approximate.</p></div><Link className="button secondary" href="/admin/analytics/visitors">All visitors</Link></div>
    <div className="analytics-metrics"><article className="analytics-metric"><span>Total sessions</span><strong>{sessionTotal}</strong><small>All retained sessions</small></article><article className="analytics-metric"><span>Page views</span><strong>{totals._sum.pageViews ?? 0}</strong><small>Retained recorded page opens</small></article><article className="analytics-metric"><span>Active time</span><strong>{Math.floor((totals._sum.activeSeconds ?? 0) / 60)}m {(totals._sum.activeSeconds ?? 0) % 60}s</strong><small>Visible and recently active; retained sessions</small></article><article className="analytics-metric"><span>Country</span><strong>{visitor.countryCode ?? "Unknown"}</strong><small>Approximate country code</small></article></div>
    <section className="panel analytics-panel"><h3>Device summary</h3><div className="analytics-list"><div className="analytics-list-row"><span>Device / browser / OS</span><strong>{[visitor.deviceType, visitor.browser, visitor.operatingSystem].filter(Boolean).join(" · ") || "Unknown"}</strong></div><div className="analytics-list-row"><span>Timezone</span><strong>{visitor.timezone ?? "Unknown"}</strong></div><div className="analytics-list-row"><span>First seen</span><strong>{date(visitor.firstSeenAt)}</strong></div><div className="analytics-list-row"><span>Last activity</span><strong>{date(visitor.lastSeenAt)}</strong></div></div></section>
    <section className="panel analytics-panel"><h3>Session history and page timeline</h3>{sessions.length ? sessions.map((session) => <article className="analytics-session" key={session.id}><header><Link className="text-link" href={`/admin/analytics/sessions/${session.id}`}>{session.reference}</Link><span>{date(session.startedAt)} · {session.source}</span></header><p>{session.pageViews} page views · {Math.floor(session.activeSeconds / 60)}m {session.activeSeconds % 60}s active · entry {session.entryPath}{session._count.pages > session.pages.length ? ` · first ${session.pages.length} of ${session._count.pages} pages shown` : ""}</p><ol>{session.pages.map((page) => <li key={page.id}><time>{date(page.arrivedAt)}</time><Link href={page.category === "poem" ? `/poems/${page.path.split("/").at(-1)}` : page.path}>{page.title}</Link><small>{page.category} · {Math.floor(page.activeSeconds / 60)}m {page.activeSeconds % 60}s active · {page.maxScrollPercent}% max scroll</small>{page.poemId && <small>Poem: {titles.get(page.poemId) ?? "Unavailable"}</small>}</li>)}</ol></article>) : <div className="analytics-empty"><strong>No sessions recorded</strong><span>This visitor has no recorded sessions.</span></div>}<nav className="analytics-pagination" aria-label="Visitor session pages"><span>Sessions {(pageNumber - 1) * 25 + (sessions.length ? 1 : 0)}–{Math.min(pageNumber * 25, sessionTotal)} of {sessionTotal}</span>{pageNumber > 1 && <Link className="button secondary" href={`/admin/analytics/visitors/${visitor.id}?page=${pageNumber - 1}`}>Previous</Link>}{pageNumber * 25 < sessionTotal && <Link className="button secondary" href={`/admin/analytics/visitors/${visitor.id}?page=${pageNumber + 1}`}>Next</Link>}</nav></section>
    <p className="analytics-footnote">No IP addresses, email addresses, exact location, or external browsing history are stored in this profile.</p>
  </AdminShell>;
}
