import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function PoemAnalytics({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(); const { id } = await params;
  const poem = await db.poem.findUnique({ where: { id }, select: { id: true, title: true, slug: true } });
  if (!poem) notFound();
  const [views, aggregate, funnel] = await Promise.all([
    db.analyticsPageView.count({ where: { poemId: id } }),
    db.analyticsPageView.aggregate({ where: { poemId: id }, _avg: { activeSeconds: true, maxScrollPercent: true }, _sum: { activeSeconds: true }, _max: { activeSeconds: true } }),
    db.analyticsEvent.groupBy({ by: ["type"], where: { poemId: id, type: { in: ["scroll_25", "scroll_50", "scroll_75", "scroll_100"] } }, _count: { _all: true } }),
  ]);
  const funnelCounts = new Map(funnel.map((row) => [row.type, row._count._all]));
  return <AdminShell title="Poem analytics" admin={admin}><div className="analytics-heading"><div><p className="eyebrow">Measured poem performance</p><h2>{poem.title}</h2><p>Views include public poem opens after optional consent. Scroll progress estimates visibility, not reading comprehension.</p></div><Link className="button secondary" href={`/poems/${poem.slug}`}>Open public poem</Link></div><div className="analytics-metrics"><article className="analytics-metric"><span>Views</span><strong>{views}</strong><small>Recorded opens</small></article><article className="analytics-metric"><span>Total active</span><strong>{Math.floor((aggregate._sum.activeSeconds ?? 0) / 60)}m</strong><small>Visible, recent activity</small></article><article className="analytics-metric"><span>Average active</span><strong>{Math.round(aggregate._avg.activeSeconds ?? 0)}s</strong><small>Per recorded page view</small></article><article className="analytics-metric"><span>Average max scroll</span><strong>{Math.round(aggregate._avg.maxScrollPercent ?? 0)}%</strong><small>Approximate progress</small></article></div><section className="panel analytics-panel"><h3>Scroll progress funnel</h3><p>Unique recorded milestone events; a lower stage count is expected as visitors leave.</p><div className="analytics-list">{[25, 50, 75, 100].map((step) => <div className="analytics-list-row" key={step}><span>Reached {step}%</span><strong>{funnelCounts.get(`scroll_${step}`) ?? 0}</strong></div>)}</div><p className="analytics-footnote">Unique readers, repeat views, reactions and share clicks are not currently distinguishable or connected to this event stream. No historical activity is backfilled.</p></section></AdminShell>;
}
