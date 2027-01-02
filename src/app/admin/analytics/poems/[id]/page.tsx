import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { AnalyticsTrendChart } from "@/components/analytics-trend-chart";
import { requireAdmin } from "@/lib/auth";
import { analyticsAggregateDayRange } from "@/lib/analytics-aggregate-dates";
import { analyticsWindow } from "@/lib/analytics-report";
import { analyticsDetailRetentionDays } from "@/lib/analytics-retention";
import { percentChange, previousPeriodWindow } from "@/lib/analytics-comparison";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const ranges = [["24h", "24 hours"], ["today", "Today"], ["yesterday", "Yesterday"], ["7d", "7 days"], ["14d", "14 days"], ["30d", "30 days"], ["90d", "90 days"], ["week", "This week"], ["last-week", "Previous week"], ["month", "This month"], ["last-month", "Previous month"], ["year", "This year"], ["last-year", "Previous year"], ["all", "All time"]];
const number = (value: number) => new Intl.NumberFormat("en-CA").format(value);

export default async function PoemAnalytics({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const admin = await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const poem = await db.poem.findUnique({ where: { id }, select: { id: true, title: true, slug: true } });
  if (!poem) notFound();
  const window = analyticsWindow(query.range, new Date(), query.from, query.to);
  const from = window.from ?? new Date(0);
  const range = { gte: from, lt: window.to };
  const aggregateDays = analyticsAggregateDayRange(window.from, window.to);
  const where = { poemId: id, arrivedAt: range };
  const [views, details, funnel, uniqueRows, shares, likes, comments, archived, archivedCompletion, dailyDetails, dailyArchived] = await Promise.all([
    db.analyticsPageView.count({ where }),
    db.analyticsPageView.aggregate({ where, _avg: { maxScrollPercent: true }, _sum: { activeSeconds: true } }),
    db.analyticsEvent.groupBy({ by: ["type"], where: { poemId: id, occurredAt: range, type: { in: ["scroll_25", "scroll_50", "scroll_75", "scroll_100"] } }, _count: { _all: true } }),
    db.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(DISTINCT "session"."visitorId")::bigint AS count FROM "AnalyticsPageView" AS "page" JOIN "AnalyticsSession" AS "session" ON "session"."id" = "page"."sessionId" WHERE "page"."poemId" = ${id} AND "page"."arrivedAt" >= ${from} AND "page"."arrivedAt" < ${window.to}`,
    db.analyticsEvent.count({ where: { poemId: id, type: "share_link", occurredAt: range } }),
    db.poemLike.count({ where: { poemId: id, createdAt: range } }),
    db.poemComment.count({ where: { poemId: id, status: "APPROVED", createdAt: range } }),
    db.analyticsDailyAggregate.aggregate({ where: { kind: "poem", dimensionKey: id, day: aggregateDays }, _sum: { count: true, activeSeconds: true } }),
    db.analyticsDailyAggregate.aggregate({ where: { kind: "completion", dimensionKey: id, day: aggregateDays }, _sum: { count: true } }),
    db.$queryRaw<Array<{ label: string; count: bigint }>>`SELECT TO_CHAR(DATE_TRUNC('day', "arrivedAt" AT TIME ZONE 'America/Toronto'), 'YYYY-MM-DD') AS label, COUNT(*)::bigint AS count FROM "AnalyticsPageView" WHERE "poemId" = ${id} AND "arrivedAt" >= ${from} AND "arrivedAt" < ${window.to} GROUP BY 1 ORDER BY 1 ASC`,
    db.analyticsDailyAggregate.groupBy({ by: ["day"], where: { kind: "poem", dimensionKey: id, day: aggregateDays }, _sum: { count: true } }),
  ]);
  const archivedViews = Number(archived._sum.count ?? BigInt(0));
  const totalViews = views + archivedViews;
  const activeSeconds = Number(details._sum.activeSeconds ?? 0) + Number(archived._sum.activeSeconds ?? BigInt(0));
  const funnelCounts = new Map(funnel.map((row) => [row.type, row._count._all]));
  funnelCounts.set("scroll_100", (funnelCounts.get("scroll_100") ?? 0) + Number(archivedCompletion._sum.count ?? BigInt(0)));
  const completionCount = funnelCounts.get("scroll_100") ?? 0;
  const daily = new Map(dailyDetails.map((row) => [row.label, Number(row.count)]));
  for (const row of dailyArchived) {
    const label = row.day.toISOString().slice(0, 10);
    daily.set(label, (daily.get(label) ?? 0) + Number(row._sum.count ?? BigInt(0)));
  }
  const trend = [...daily].sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value }));
  let comparisonText = "Previous-period comparison unavailable for All time.";
  let periodChanges: { active: string; completion: string; likes: string; comments: string; shares: string } | null = null;
  const previousWindow = previousPeriodWindow(window.from, window.to);
  if (previousWindow) {
    const { from: previousFrom, to: previousTo } = previousWindow;
    const previousDays = analyticsAggregateDayRange(previousFrom, previousTo);
    const [previousViews, previousArchive, previousDetails, previousArchivedCompletion, previousCompletionEvents, previousShares, previousLikes, previousComments, retentionSetting] = await Promise.all([
      db.analyticsPageView.count({ where: { poemId: id, arrivedAt: { gte: previousFrom, lt: previousTo } } }),
      db.analyticsDailyAggregate.aggregate({ where: { kind: "poem", dimensionKey: id, day: previousDays }, _sum: { count: true, activeSeconds: true } }),
      db.analyticsPageView.aggregate({ where: { poemId: id, arrivedAt: { gte: previousFrom, lt: previousTo } }, _sum: { activeSeconds: true } }),
      db.analyticsDailyAggregate.aggregate({ where: { kind: "completion", dimensionKey: id, day: previousDays }, _sum: { count: true } }),
      db.analyticsEvent.count({ where: { poemId: id, type: "scroll_100", occurredAt: { gte: previousFrom, lt: previousTo } } }),
      db.analyticsEvent.count({ where: { poemId: id, type: "share_link", occurredAt: { gte: previousFrom, lt: previousTo } } }),
      db.poemLike.count({ where: { poemId: id, createdAt: { gte: previousFrom, lt: previousTo } } }),
      db.poemComment.count({ where: { poemId: id, status: "APPROVED", createdAt: { gte: previousFrom, lt: previousTo } } }),
      db.analyticsSetting.findUnique({ where: { key: "detail_retention_days" }, select: { value: true } }),
    ]);
    const previousTotal = previousViews + Number(previousArchive._sum.count ?? BigInt(0));
    comparisonText = previousTotal === 0 ? (totalViews === 0 ? "No views in either period." : "New views this period; the previous period had none.") : `${totalViews >= previousTotal ? "+" : ""}${Math.round((totalViews - previousTotal) / previousTotal * 100)}% compared with the previous period.`;
    const previousActiveSeconds = (previousDetails._sum.activeSeconds ?? 0) + Number(previousArchive._sum.activeSeconds ?? BigInt(0));
    const archivedPreviousCompletion = Number(previousArchivedCompletion._sum.count ?? BigInt(0));
    const previousCompletion = previousCompletionEvents + archivedPreviousCompletion;
    const retentionCutoff = new Date(new Date().getTime() - analyticsDetailRetentionDays(retentionSetting?.value) * 24 * 60 * 60 * 1000);
    periodChanges = {
      active: percentChange(activeSeconds, previousActiveSeconds),
      completion: percentChange(completionCount, previousCompletion),
      likes: percentChange(likes, previousLikes),
      comments: percentChange(comments, previousComments),
      shares: previousFrom < retentionCutoff ? "Unavailable beyond detail retention" : percentChange(shares, previousShares),
    };
  }
  const visitors = Number(uniqueRows[0]?.count ?? BigInt(0));
  const completionRate = totalViews ? Math.min(100, Math.round((funnelCounts.get("scroll_100") ?? 0) / totalViews * 100)) : null;
  return <AdminShell title="Poem analytics" admin={admin}>
    <div className="analytics-heading"><div><p className="eyebrow">Measured poem performance · {window.label}</p><h2>{poem.title}</h2><p>Views include consented public poem opens. Scroll progress estimates visible page position, not comprehension.</p></div><div className="admin-actions"><Link className="button secondary" href={`/admin/poems/${poem.id}`}>Edit poem</Link>{poem.slug ? <Link className="button secondary" href={`/poems/${poem.slug}`}>Open public poem</Link> : null}</div></div>
    <form className="analytics-range" aria-label="Poem reporting period"><label htmlFor="poem-range">Reporting period<select id="poem-range" name="range" defaultValue={query.range ?? "30d"}>{ranges.map(([value, label]) => <option value={value} key={value}>{label}</option>)}<option value="custom">Custom dates</option></select></label><label htmlFor="poem-from">From<input id="poem-from" type="date" name="from" defaultValue={query.from} /></label><label htmlFor="poem-to">Through<input id="poem-to" type="date" name="to" defaultValue={query.to} /></label><button className="button secondary" type="submit">Apply</button></form>
    <div className="analytics-metrics"><article className="analytics-metric"><span>Recorded opens</span><strong>{number(totalViews)}</strong><small>{comparisonText}</small></article><article className="analytics-metric"><span>Estimated unique browsers</span><strong>{number(visitors)}</strong><small>Retained consented records only; devices/cookie deletion affect estimates</small></article><article className="analytics-metric"><span>Active reading time</span><strong>{Math.floor(activeSeconds / 60)}m {activeSeconds % 60}s</strong><small>Visible, recently active seconds; archived totals included{periodChanges ? ` · ${periodChanges.active} vs previous period` : ""}</small></article><article className="analytics-metric"><span>Average maximum scroll</span><strong>{details._avg.maxScrollPercent === null ? "—" : `${Math.round(details._avg.maxScrollPercent)}%`}</strong><small>Retained detail only · current retention window</small></article><article className="analytics-metric"><span>100% visibility estimate</span><strong>{completionRate === null ? "—" : `${completionRate}%`}</strong><small>Milestone events ÷ recorded opens; not proof of reading{periodChanges ? ` · ${periodChanges.completion} completion events vs previous period` : ""}</small></article><article className="analytics-metric"><span>Link shares</span><strong>{number(shares)}</strong><small>Only consented share actions{periodChanges ? ` · ${periodChanges.shares} vs previous period` : ""}</small></article><article className="analytics-metric"><span>Appreciations</span><strong>{number(likes)}</strong><small>Actual likes; counted separately from optional analytics{periodChanges ? ` · ${periodChanges.likes} vs previous period` : ""}</small></article><article className="analytics-metric"><span>Approved comments</span><strong>{number(comments)}</strong><small>Approved submissions{periodChanges ? ` · ${periodChanges.comments} vs previous period` : ""}</small></article></div>
    <section className="analytics-columns"><article className="panel analytics-panel"><h3>Daily poem opens</h3><p>Toronto calendar dates · archived daily opens are included.</p><AnalyticsTrendChart points={trend} /></article><article className="panel analytics-panel"><h3>Estimated reading funnel</h3><p>Milestones are unique per page view. A scroll milestone does not confirm the text was read.</p><div className="analytics-list">{[25, 50, 75, 100].map((step) => <div className="analytics-list-row" key={step}><span>Reached {step}%</span><strong>{number(funnelCounts.get(`scroll_${step}`) ?? 0)}</strong></div>)}</div><p className="analytics-footnote">Older daily archives preserve 100% milestone totals; 25%, 50%, and 75% milestones are available only while detailed event records remain.</p></article></section>
    <p className="analytics-footnote">Dates use America/Toronto. Location is not collected by this implementation. Detailed unique-browser counts, average scroll, link-share events, and 25/50/75% milestones follow the configured detail-retention period.</p>
  </AdminShell>;
}
