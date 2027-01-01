import Link from "next/link";
import { Activity, ArrowDownRight, BookOpen, Globe2, Timer, Users } from "lucide-react";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { analyticsComparison, analyticsOverview, analyticsWindow } from "@/lib/analytics-report";
import { AnalyticsTrendChart } from "@/components/analytics-trend-chart";

export const dynamic = "force-dynamic";

const ranges = [["24h", "24 hours"], ["today", "Today"], ["yesterday", "Yesterday"], ["7d", "7 days"], ["14d", "14 days"], ["30d", "30 days"], ["90d", "90 days"], ["week", "This week"], ["last-week", "Previous week"], ["month", "This month"], ["last-month", "Previous month"], ["year", "This year"], ["last-year", "Previous year"], ["all", "All time"]];
const number = (value: number) => new Intl.NumberFormat("en-CA").format(value);
const duration = (seconds: number) => seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;

export default async function AnalyticsOverviewPage({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const window = analyticsWindow(query.range, new Date(), query.from, query.to);
  const data = await analyticsOverview(window.from, window.to);
  const comparison = await analyticsComparison(window.from, window.to);
  const trend = (current: number, previous: number | undefined) => previous === undefined ? "Comparison unavailable" : previous === 0 ? (current === 0 ? "No activity in either period" : "New activity this period") : `${current >= previous ? "+" : ""}${Math.round(((current - previous) / previous) * 100)}% vs previous period`;
  const metrics = [
    { label: "Live sessions", value: number(data.totals.live), note: "Session heartbeat within 60 seconds", icon: Activity },
    { label: "Estimated unique browsers", value: number(data.totals.visitors), note: `${window.label} · ${trend(data.totals.visitors, comparison?.visitors)}`, icon: Users },
    { label: "Visits", value: number(data.totals.sessions), note: `Consent-based · ${trend(data.totals.sessions, comparison?.sessions)}`, icon: Activity },
    { label: "Page views", value: number(data.totals.pageViews), note: `Recorded after consent · ${trend(data.totals.pageViews, comparison?.pageViews)}`, icon: BookOpen },
    { label: "Poem views", value: number(data.totals.poemViews), note: `${window.label} · ${trend(data.totals.poemViews, comparison?.poemViews)}`, icon: BookOpen },
    { label: "Active reading", value: duration(data.totals.activeSeconds), note: `Visible and recently active · ${trend(data.totals.activeSeconds, comparison?.activeSeconds)}`, icon: Timer },
    { label: "Average active session", value: duration(data.totals.averageSessionActiveSeconds), note: "Measured active seconds per session", icon: Timer },
    { label: "Pages per session", value: data.totals.pagesPerSession === null ? "—" : data.totals.pagesPerSession.toFixed(1), note: "Page views divided by recorded sessions", icon: BookOpen },
    { label: "Today", value: number(data.totals.visitorsToday), note: "Visitors · Toronto calendar day", icon: Users },
    { label: "New browser references", value: number(data.totals.newVisitors), note: "First observed in the selected period", icon: Users },
    { label: "Returning browser references", value: number(data.totals.returningVisitors), note: "First seen earlier and active in this period · estimated", icon: Users },
    { label: "Scroll completion estimate", value: data.totals.scrollCompletionRate === null ? "—" : `${data.totals.scrollCompletionRate}%`, note: `100% scroll milestones ÷ poem opens; not proof of reading · ${comparison?.poemViews ? `${Math.min(100, Math.round(comparison.completions / comparison.poemViews * 100))}% previous period` : "previous period unavailable"}`, icon: Activity },
    { label: "Top country", value: data.countries[0]?.code ?? "Unknown", note: data.countries[0] ? `${number(data.countries[0].count)} visitors · approximate` : "No country data available", icon: Globe2 },
    { label: "Poem appreciations", value: number(data.totals.likes), note: "Actual poem likes · separate from optional analytics", icon: BookOpen },
    { label: "Approved comments", value: number(data.totals.approvedComments), note: "Publicly approved reader comments", icon: Users },
    { label: "Link shares initiated", value: number(data.totals.consentedShares), note: "Recorded only after analytics consent · retention bounded", icon: Activity },
    { label: "Most popular collection", value: data.topCollection?.title ?? "—", note: data.topCollection ? `${number(data.topCollection.views)} recorded page views` : "No collection page views in this period", icon: BookOpen },
    { label: "Top traffic source", value: data.sources[0]?.name ?? "—", note: data.sources[0] ? `${number(data.sources[0].count)} consented sessions` : "No source data in this period", icon: Globe2 },
  ];
  return <AdminShell title="Analytics overview" admin={admin}>
    <div className="analytics-heading"><div><p className="eyebrow">First-party · consent based</p><h2>Reader activity</h2><p>Only activity from visitors who accepted analytics is included. Values are calculated from recorded events.</p></div><form className="analytics-range"><label htmlFor="range">Reporting period<select id="range" name="range" defaultValue={query.range ?? "30d"}>{ranges.map(([value, label]) => <option value={value} key={value}>{label}</option>)}<option value="custom">Custom dates</option></select></label><label htmlFor="from">From<input id="from" type="date" name="from" defaultValue={query.from} /></label><label htmlFor="to">Through<input id="to" type="date" name="to" defaultValue={query.to} /></label><button className="button secondary" type="submit">Apply</button></form></div>
    <div className="analytics-metrics">{metrics.map((item) => { const Icon = item.icon; return <article className="analytics-metric" key={item.label}><div className="analytics-metric-top"><span>{item.label}</span><Icon aria-hidden /></div><strong>{item.value}</strong><small>{item.note}</small></article>; })}</div>
    <section className="analytics-columns"><article className="panel analytics-panel"><div className="analytics-panel-title"><div><h3>Page activity</h3><p>Recorded page views and sessions by Toronto calendar date · {window.label}</p></div><Link className="text-link" href="/admin/analytics/pages">All pages</Link></div><AnalyticsTrendChart points={data.daily.map(({ label, views, sessions }) => ({ label, value: views, sessions }))} /></article>
      <article className="panel analytics-panel"><div className="analytics-panel-title"><div><h3>Traffic sources</h3><p>First visit source classification</p></div><Link className="text-link" href="/admin/analytics/sources">Details</Link></div>{data.sources.length ? <div className="analytics-list">{data.sources.map((item) => <div className="analytics-list-row" key={item.name}><span>{item.name}</span><strong>{number(item.count)}</strong></div>)}</div> : <div className="analytics-empty"><Globe2 aria-hidden /><strong>No source data yet</strong><span>Direct and referral visits will be summarized after consent.</span></div>}</article></section>
    <section className="analytics-columns"><article className="panel analytics-panel"><div className="analytics-panel-title"><div><h3>Most viewed poems</h3><p>Views are page opens, not confirmed reads.</p></div><Link className="text-link" href="/admin/analytics/poems">All poems</Link></div>{data.poems.length ? <div className="analytics-list">{data.poems.map((item) => <Link className="analytics-list-row" href={`/admin/analytics/poems/${item.id}`} key={item.id}><span>{item.title}<small>{item.averageScroll}% average maximum scroll · {duration(item.averageActiveSeconds)} active average</small></span><strong>{number(item.views)}</strong></Link>)}</div> : <div className="analytics-empty"><BookOpen aria-hidden /><strong>No poem views recorded</strong><span>Only published public poem views are counted.</span></div>}</article>
      <article className="panel analytics-panel"><div className="analytics-panel-title"><div><h3>Top pages</h3><p>Internal pages only</p></div></div>{data.pages.length ? <div className="analytics-list">{data.pages.slice(0, 8).map((item) => <div className="analytics-list-row" key={item.path}><span>{item.title}<small><code>{item.path}</code></small></span><strong>{number(item.views)}</strong></div>)}</div> : <div className="analytics-empty"><BookOpen aria-hidden /><strong>No page views recorded</strong><span>There is no historical data before consent was added.</span></div>}</article></section>
    <div className="analytics-note"><ArrowDownRight aria-hidden /><span>Active reading counts visible time while the visitor has interacted recently. Scroll completion is an estimate and does not prove a poem was read. Location is approximate; IP addresses are not collected by this implementation.</span></div>
  </AdminShell>;
}
