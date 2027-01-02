import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { AnalyticsBreakdownChart } from "@/components/analytics-breakdown-chart";
import { requireAdmin } from "@/lib/auth";
import { analyticsAggregateDayRange } from "@/lib/analytics-aggregate-dates";
import { analyticsWindow } from "@/lib/analytics-report";
import { buildPoemComparisonRow } from "@/lib/poem-comparison";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const ranges = [["24h", "24 hours"], ["7d", "7 days"], ["14d", "14 days"], ["30d", "30 days"], ["90d", "90 days"], ["month", "This month"], ["last-month", "Previous month"], ["all", "All time"]];
const number = (value: number) => new Intl.NumberFormat("en-CA").format(value);

export default async function ComparePoemsPage({ searchParams }: { searchParams: Promise<{ poem?: string | string[]; range?: string; from?: string; to?: string }> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const available = await db.poem.findMany({ orderBy: [{ title: "asc" }, { id: "asc" }], take: 200, select: { id: true, title: true } });
  const requestedIds = (Array.isArray(query.poem) ? query.poem.slice(0, 24) : query.poem ? [query.poem] : []).filter((id) => available.some((poem) => poem.id === id));
  const uniqueRequestedIds = [...new Set(requestedIds)];
  const selectionTrimmed = uniqueRequestedIds.length > 6;
  const selectedIds = uniqueRequestedIds.slice(0, 6);
  const window = analyticsWindow(query.range, new Date(), query.from, query.to);
  const from = window.from ?? new Date(0);
  const period = { gte: from, lt: window.to };
  const aggregateDays = analyticsAggregateDayRange(window.from, window.to);
  let rows: ReturnType<typeof buildPoemComparisonRow>[] = [];
  if (selectedIds.length >= 2) {
    const [details, events, likes, comments, archives] = await Promise.all([
      db.analyticsPageView.groupBy({ by: ["poemId"], where: { poemId: { in: selectedIds }, arrivedAt: period }, _count: { _all: true }, _sum: { activeSeconds: true }, _avg: { maxScrollPercent: true } }),
      db.analyticsEvent.groupBy({ by: ["poemId", "type"], where: { poemId: { in: selectedIds }, occurredAt: period, type: { in: ["scroll_100", "share_link"] } }, _count: { _all: true } }),
      db.poemLike.groupBy({ by: ["poemId"], where: { poemId: { in: selectedIds }, createdAt: period }, _count: { _all: true } }),
      db.poemComment.groupBy({ by: ["poemId"], where: { poemId: { in: selectedIds }, status: "APPROVED", createdAt: period }, _count: { _all: true } }),
      db.analyticsDailyAggregate.groupBy({ by: ["kind", "dimensionKey"], where: { kind: { in: ["poem", "completion"] }, dimensionKey: { in: selectedIds }, day: aggregateDays }, _sum: { count: true, activeSeconds: true } }),
    ]);
    rows = selectedIds.map((id) => {
      const detail = details.find((item) => item.poemId === id);
      const archive = archives.filter((item) => item.dimensionKey === id);
      const eventCount = (type: string) => events.find((item) => item.poemId === id && item.type === type)?._count._all ?? 0;
      const poem = available.find((item) => item.id === id)!;
      return buildPoemComparisonRow({
        id,
        title: poem.title,
        detailViews: detail?._count._all ?? 0,
        detailActiveSeconds: detail?._sum.activeSeconds ?? 0,
        averageScrollPercent: detail?._avg.maxScrollPercent ?? null,
        archivedViews: Number(archive.find((item) => item.kind === "poem")?._sum.count ?? BigInt(0)),
        archivedActiveSeconds: Number(archive.find((item) => item.kind === "poem")?._sum.activeSeconds ?? BigInt(0)),
        visibleCompletionEvents: eventCount("scroll_100"),
        archivedCompletionEvents: Number(archive.find((item) => item.kind === "completion")?._sum.count ?? BigInt(0)),
        likes: likes.find((item) => item.poemId === id)?._count._all ?? 0,
        approvedComments: comments.find((item) => item.poemId === id)?._count._all ?? 0,
        shares: eventCount("share_link"),
      });
    });
  }
  return <AdminShell title="Compare poems" admin={admin}>
    <div className="analytics-heading"><div><p className="eyebrow">Measured content comparison · {window.label}</p><h2>Compare poem performance</h2><p>Compare up to six poems using recorded opens, active time and actual engagement. Archived open and completion totals are included; detailed scroll and unique-reader information follows retention.</p></div><Link className="button secondary" href="/admin/analytics/poems">Poem analytics</Link></div>
    <form className="panel analytics-panel analytics-filter-form" aria-label="Select poems to compare">
      <label>Reporting period<select name="range" defaultValue={query.range ?? "30d"}>{ranges.map(([value, label]) => <option value={value} key={value}>{label}</option>)}<option value="custom">Custom dates</option></select></label>
      <label>From<input type="date" name="from" defaultValue={query.from} /></label>
      <label>Through<input type="date" name="to" defaultValue={query.to} /></label>
      <fieldset className="poem-compare-picker"><legend>Choose 2–6 poems</legend>{available.length ? available.map((poem) => <label key={poem.id}><input type="checkbox" name="poem" value={poem.id} defaultChecked={selectedIds.includes(poem.id)} />{poem.title}</label>) : <span>No poems are available.</span>}</fieldset>
      <button className="button" type="submit">Compare selected poems</button>
    </form>
    {selectedIds.length === 1 ? <section className="panel-empty"><strong>Select at least two poems</strong><p>Choose up to six poems to compare recorded performance.</p></section> : null}
    {selectionTrimmed ? <section className="panel-empty"><strong>Selection limited to six poems</strong><p>Only the first six valid selected records are included.</p></section> : null}
    {rows.length ? <>
      <section className="analytics-columns">
        <AnalyticsBreakdownChart title="Recorded opens" description="Detailed and archived consented poem opens in the selected period." items={rows.map((row) => ({ label: row.title, value: row.views }))} unit="opens" />
        <AnalyticsBreakdownChart title="Average active reading seconds per open" description="Estimated active seconds divided by all recorded opens, including archived totals." items={rows.map((row) => ({ label: row.title, value: row.averageActiveSeconds ?? 0 }))} unit="seconds per open" />
      </section>
      <section className="panel analytics-panel"><h3>Selected poem metrics</h3><div className="admin-table-wrap poem-comparison-wide"><table className="admin-table"><thead><tr><th>Poem</th><th>Recorded opens</th><th>Active time</th><th>Seconds / open</th><th>Scroll average</th><th>Completion estimate</th><th>Likes</th><th>Approved comments</th><th>Shares</th><th>Actions / 100 opens</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><th scope="row"><Link className="text-link" href={`/admin/analytics/poems/${row.id}`}>{row.title}</Link></th><td>{number(row.views)}</td><td>{Math.floor(row.activeSeconds / 60)}m {row.activeSeconds % 60}s</td><td>{row.averageActiveSeconds ?? "—"}</td><td>{row.averageScrollPercent === null ? "—" : `${Math.round(row.averageScrollPercent)}%`}</td><td>{row.completionPercent === null ? "—" : `${row.completionPercent}%`}</td><td>{number(row.likes)}</td><td>{number(row.approvedComments)}</td><td>{number(row.shares)}</td><td>{row.engagementPer100Views === null ? "—" : row.engagementPer100Views}</td></tr>)}</tbody></table></div><div className="poem-comparison-cards">{rows.map((row) => <article className="poem-comparison-card" key={row.id}><h4><Link className="text-link" href={`/admin/analytics/poems/${row.id}`}>{row.title}</Link></h4><dl><div><dt>Recorded opens</dt><dd>{number(row.views)}</dd></div><div><dt>Active time</dt><dd>{Math.floor(row.activeSeconds / 60)}m {row.activeSeconds % 60}s</dd></div><div><dt>Seconds per open</dt><dd>{row.averageActiveSeconds ?? "—"}</dd></div><div><dt>Average scroll</dt><dd>{row.averageScrollPercent === null ? "—" : `${Math.round(row.averageScrollPercent)}%`}</dd></div><div><dt>Completion estimate</dt><dd>{row.completionPercent === null ? "—" : `${row.completionPercent}%`}</dd></div><div><dt>Likes</dt><dd>{number(row.likes)}</dd></div><div><dt>Approved comments</dt><dd>{number(row.approvedComments)}</dd></div><div><dt>Shares</dt><dd>{number(row.shares)}</dd></div><div><dt>Actions per 100 opens</dt><dd>{row.engagementPer100Views === null ? "—" : row.engagementPer100Views}</dd></div></dl></article>)}</div><p className="analytics-footnote">Activity actions combine likes, approved comments, and consented link shares. Per-open values are unavailable when there are no opens. Scroll averages use retained detail; completion remains an estimate, not proof of reading.</p></section>
    </> : null}
    {!rows.length && selectedIds.length === 0 ? <section className="analytics-empty"><strong>Select poems to compare</strong><span>Choose at least two above. No historical visitor or engagement data is fabricated.</span></section> : null}
  </AdminShell>;
}
