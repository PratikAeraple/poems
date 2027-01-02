import Link from "next/link";
import { Activity, CircleHelp, Users } from "lucide-react";
import { AdminShell } from "@/components/admin-shell";
import { AdminLiveVisitors } from "@/components/admin-live-visitors";
import { CampaignLinkBuilder } from "@/components/campaign-link-builder";
import { AnalyticsSettingsForm } from "@/components/analytics-settings-form";
import { AnalyticsBreakdownChart } from "@/components/analytics-breakdown-chart";
import { AnalyticsDonutChart } from "@/components/analytics-donut-chart";
import { AnalyticsVisitorColumns } from "@/components/analytics-visitor-columns";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { analyticsWindow } from "@/lib/analytics-report";
import { boundedAnalyticsInteger } from "@/lib/analytics-filters";
import { ANALYTICS_DETAIL_RETENTION_DAYS, analyticsDetailRetentionDays, cohortReturnRates } from "@/lib/analytics-retention";
import { geoDatabaseStatus } from "@/lib/geoip";
import { campaignSessionTrend } from "@/lib/campaign-comparison";
import { parseAnalyticsVisitorSort } from "@/lib/analytics-visitor-sort";
import { bestHistoricalReadingWindow } from "@/lib/analytics-heatmap";
import { percentChange, previousPeriodWindow } from "@/lib/analytics-comparison";

const sections: Record<string, { title: string; description: string }> = {
  live: { title: "Live visitors", description: "Consented visitors with activity in the last five minutes. Presence is approximate and expires automatically." },
  visitors: { title: "All visitors", description: "Pseudonymous first-party profiles created only after analytics consent." },
  sessions: { title: "Individual sessions", description: "Consent-based visits with measured page activity." },
  pages: { title: "Page analytics", description: "Internal page views and visible active time. No external browsing is tracked." },
  poems: { title: "Poem analytics", description: "Public poem opens and approximate reading engagement." },
  geography: { title: "Geographic analytics", description: "Location collection is disabled until an authenticated trusted-proxy boundary is available. No visitor IP or location is currently recorded." },
  devices: { title: "Devices and browsers", description: "Coarse user-agent categories and visitor-selected browser dimensions." },
  sources: { title: "Traffic sources", description: "Referrer domain and allowlisted campaign source, medium, and campaign values." },
  reading: { title: "Reading behaviour", description: "Active visible time and maximum scroll milestones are engagement estimates." },
  engagement: { title: "Engagement", description: "Consented reading, protection, and share events alongside separately counted poem appreciation and moderated comments." },
  retention: { title: "Returning visitors", description: "Pseudonymous first-party visitor returns. Cookie deletion and other devices can change these estimates." },
  heatmap: { title: "Activity heatmap", description: "Consented session starts grouped by Toronto weekday and hour." },
  reports: { title: "Reports", description: "Export bounded, aggregate-only CSV reports for the selected period." },
  settings: { title: "Analytics settings", description: "Review the active first-party collection and retention defaults." },
};

export async function AnalyticsSectionPage({ section, searchParams }: { section: string; searchParams: Promise<{ range?: string; from?: string; to?: string; q?: string; country?: string; device?: string; browser?: string; source?: string; online?: string; minPages?: string; minMinutes?: string; page?: string; protectionType?: string; sort?: string; direction?: string }> }) {
  const admin = await requireAdmin();
  const data = sections[section];
  if (!data) return <AdminShell title="Analytics" admin={admin}><div className="panel-empty"><CircleHelp aria-hidden /><h2>Analytics page not found</h2><Link className="text-link" href="/admin/analytics">Back to overview</Link></div></AdminShell>;
  const query = await searchParams;
  const now = new Date();
  const window = analyticsWindow(query.range, now, query.from, query.to);
  const detailRetentionDays = ["settings", "retention", "devices", "sources", "engagement"].includes(section)
    ? analyticsDetailRetentionDays((await db.analyticsSetting.findUnique({ where: { key: "detail_retention_days" }, select: { value: true } }))?.value)
    : ANALYTICS_DETAIL_RETENTION_DAYS;
  const candidatePrevious = previousPeriodWindow(window.from, window.to);
  const comparisonCutoff = new Date(now.getTime() - detailRetentionDays * 24 * 60 * 60_000);
  const retainedPrevious = candidatePrevious && candidatePrevious.from >= comparisonCutoff ? candidatePrevious : null;
  const geoStatus = section === "geography" ? await geoDatabaseStatus() : null;
  if (section === "live") return <AdminShell title="Live visitors" admin={admin}><div className="analytics-heading"><div><p className="eyebrow">Consent-based · updated every 10 seconds</p><h2>Live visitors</h2><p>Recent browser heartbeats provide an approximate view of active sessions. This is not proof that someone is currently reading.</p></div></div><AdminLiveVisitors /></AdminShell>;
  const from = window.from ?? new Date(0);
  const visitorPage = Math.max(1, Math.min(10_000, Number.parseInt(query.page ?? "1", 10) || 1));
  const visitorSearch = (query.q ?? "").trim().slice(0, 32);
  const visitorCountry = /^[A-Za-z]{2}$/.test(query.country ?? "") ? query.country?.toUpperCase() : undefined;
  const visitorDevice = ["mobile", "tablet", "desktop"].includes(query.device ?? "") ? query.device : undefined;
  const { sort: visitorSort, direction: visitorDirection } = parseAnalyticsVisitorSort(query.sort, query.direction);
  const visitorOrderBy = { [visitorSort]: visitorDirection };
  const visitorPaginationUrl = (page: number) => {
    const params = new URLSearchParams({ page: String(page), range: query.range ?? "30d", sort: visitorSort, direction: visitorDirection });
    for (const key of ["from", "to", "q", "country", "device", "browser", "online"] as const) if (query[key]) params.set(key, query[key]!);
    return `/admin/analytics/visitors?${params.toString()}`;
  };
  const visitorNow = new Date();
  const visitorWhere = { withdrawnAt: null, lastSeenAt: query.online === "yes" ? { gte: new Date(visitorNow.getTime() - 5 * 60_000), lt: window.to } : { gte: from, lt: window.to }, ...(visitorSearch ? { reference: { contains: visitorSearch, mode: "insensitive" as const } } : {}), ...(visitorCountry ? { countryCode: visitorCountry } : {}), ...(visitorDevice ? { deviceType: visitorDevice } : {}), ...(query.browser ? { browser: { contains: query.browser.slice(0, 32), mode: "insensitive" as const } } : {}) };
  const sessionSearch = (query.q ?? "").trim().slice(0, 32);
  const sessionSource = /^[\p{L}\p{N}._ -]{1,80}$/u.test(query.source ?? "") ? query.source : undefined;
  const sessionDevice = ["mobile", "tablet", "desktop"].includes(query.device ?? "") ? query.device : undefined;
  const sessionBrowser = (query.browser ?? "").trim().slice(0, 32);
  const sessionMinPages = boundedAnalyticsInteger(query.minPages, 1, 1000);
  const sessionMinMinutes = boundedAnalyticsInteger(query.minMinutes, 1, 1440);
  const protectionTypes = ["blocked_copy", "blocked_cut", "blocked_context_menu", "blocked_drag", "blocked_print", "blocked_save"];
  const protectionType = protectionTypes.includes(query.protectionType ?? "") ? query.protectionType : undefined;
  const sessionPage = Math.max(1, Math.min(10_000, Number.parseInt(query.page ?? "1", 10) || 1));
  const sessionVisitorFilter = { ...(sessionDevice ? { deviceType: sessionDevice } : {}), ...(sessionBrowser ? { browser: { contains: sessionBrowser, mode: "insensitive" as const } } : {}) };
  const sessionWhere = {
    startedAt: { gte: from, lt: window.to },
    ...(sessionMinPages !== null ? { pageViews: { gte: sessionMinPages } } : {}),
    ...(sessionMinMinutes !== null ? { activeSeconds: { gte: sessionMinMinutes * 60 } } : {}),
    ...(sessionSource ? { source: sessionSource } : {}),
    ...(sessionSearch ? { OR: [{ reference: { contains: sessionSearch, mode: "insensitive" as const } }, { visitor: { reference: { contains: sessionSearch, mode: "insensitive" as const } } }] } : {}),
    ...(Object.keys(sessionVisitorFilter).length ? { visitor: sessionVisitorFilter } : {}),
  };
  let visitorTotal = 0;
  let sessionTotal = 0;
  let rows: Array<{ key: string; cells: string[]; href?: string }> = [];
  let shareItems: Array<{ label: string; value: number }> = [];
  let headers: string[] = [];
  let retentionData: { newVisitors: number; returningVisitors: number; sessions: number; uniqueBrowserRefs: number; cohorts: Array<{ week: string; size: number; mature7d: number; returned7d: number; mature30d: number; returned30d: number }> } | null = null;
  let heatmapData: Array<{ weekday: number; hour: number; sessions: bigint; activeSeconds: bigint }> = [];
  let readingWindow: ReturnType<typeof bestHistoricalReadingWindow> = null;
  let engagementRows: Array<{ type: string; count: number }> = [];
  let breakdownComparisons: Array<{ label: string; current: number; previous: number }> = [];
  let protectionEvents: Array<{ id: string; type: string; title: string; slug: string | null; occurredAt: Date }> = [];
  let journeyFlows: Array<{ fromPath: string; toPath: string; visits: bigint }> = [];
  let savedCampaigns: Array<{ id: string; name: string; url: string; visits: number; previousVisits: number | null; comparison: string; pages: number; activeSeconds: number; createdAt: string }> = [];
  if (section === "visitors") {
    const [list, total] = await Promise.all([
      db.analyticsVisitor.findMany({ where: visitorWhere, orderBy: [visitorOrderBy, { id: "asc" }], take: 50, skip: (visitorPage - 1) * 50, select: { id: true, reference: true, firstSeenAt: true, lastSeenAt: true, countryCode: true, deviceType: true, browser: true, operatingSystem: true, reader: { select: { displayName: true } } } }),
      db.analyticsVisitor.count({ where: visitorWhere }),
    ]);
    visitorTotal = total;
    headers = ["Visitor", "Linked reader", "First seen · Toronto", "Last activity · Toronto", "Country", "Device", "Browser", "OS"];
    rows = list.map((item) => ({ key: item.id, href: `/admin/analytics/visitors/${item.id}`, cells: [item.reference, item.reader?.displayName ?? "Anonymous", fmt(item.firstSeenAt), fmt(item.lastSeenAt), item.countryCode ?? "Unknown", item.deviceType ?? "Unknown", item.browser ?? "Unknown", item.operatingSystem ?? "Unknown"] }));
  } else if (section === "sessions") {
    const [sessions, total] = await Promise.all([
      db.analyticsSession.findMany({ where: sessionWhere, orderBy: { lastActiveAt: "desc" }, take: 50, skip: (sessionPage - 1) * 50, include: { visitor: { select: { reference: true, countryCode: true, deviceType: true, browser: true } }, _count: { select: { pages: true } } } }),
      db.analyticsSession.count({ where: sessionWhere }),
    ]);
    sessionTotal = total;
    headers = ["Session", "Visitor", "Started · Toronto", "Last active", "Duration", "Active time", "Pages", "Source"];
    rows = sessions.map((item) => ({ key: item.id, href: `/admin/analytics/sessions/${item.id}`, cells: [item.reference, item.visitor.reference, fmt(item.startedAt), fmt(item.lastActiveAt), mins(item.lastActiveAt.getTime() - item.startedAt.getTime()), mins(item.activeSeconds * 1000), String(item._count.pages), item.source] }));
  } else if (section === "pages" || section === "reading") {
    const [pages, flows] = await Promise.all([
      db.analyticsPageView.groupBy({ by: ["path", "title", "category"], where: { arrivedAt: { gte: from, lt: window.to } }, _count: { _all: true }, _avg: { activeSeconds: true, maxScrollPercent: true }, orderBy: { _count: { path: "desc" } }, take: 100 }),
      db.$queryRaw<Array<{ fromPath: string; toPath: string; visits: bigint }>>`WITH ordered_pages AS (
        SELECT page.path, LEAD(page.path) OVER (PARTITION BY page."sessionId" ORDER BY page."arrivedAt", page.id) AS next_path
        FROM "AnalyticsPageView" AS page
        WHERE page."arrivedAt" >= ${from} AND page."arrivedAt" < ${window.to}
      )
      SELECT path AS "fromPath", next_path AS "toPath", COUNT(*)::bigint AS visits
      FROM ordered_pages
      WHERE next_path IS NOT NULL AND path LIKE '/%' AND path NOT LIKE '//%' AND next_path LIKE '/%' AND next_path NOT LIKE '//%'
      GROUP BY path, next_path
      ORDER BY visits DESC, path ASC, next_path ASC
      LIMIT 20`,
    ]);
    journeyFlows = flows;
    headers = ["Page", "Type", "Views", "Average active", "Average maximum scroll"];
    rows = pages.map((item) => ({ key: `${item.path}:${item.category}`, cells: [item.title, item.category, String(item._count._all), mins((item._avg.activeSeconds ?? 0) * 1000), `${Math.round(item._avg.maxScrollPercent ?? 0)}%`] }));
  } else if (section === "geography") {
    const countries = await db.analyticsVisitor.groupBy({ by: ["countryCode"], where: { withdrawnAt: null, countryCode: { not: null }, lastSeenAt: { gte: from, lt: window.to } }, _count: { _all: true }, orderBy: { _count: { countryCode: "desc" } }, take: 100 });
    headers = ["Country code", "Consented visitor records", "Location quality"];
    rows = countries.map((item) => ({ key: item.countryCode ?? "unknown", cells: [item.countryCode ?? "Unknown", String(item._count._all), "Approximate country only"] }));
  } else if (section === "devices") {
    const deviceWhere = { withdrawnAt: null, lastSeenAt: { gte: from, lt: window.to } };
    const [devices, deviceTotals, priorDevices] = await Promise.all([
      db.analyticsVisitor.groupBy({ by: ["deviceType", "browser", "operatingSystem"], where: deviceWhere, _count: { _all: true }, orderBy: { _count: { deviceType: "desc" } }, take: 100 }),
      db.analyticsVisitor.groupBy({ by: ["deviceType"], where: deviceWhere, _count: { _all: true }, orderBy: { _count: { deviceType: "desc" } }, take: 8 }),
      retainedPrevious ? db.analyticsVisitor.groupBy({ by: ["deviceType"], where: { withdrawnAt: null, lastSeenAt: { gte: retainedPrevious.from, lt: retainedPrevious.to } }, _count: { _all: true } }) : Promise.resolve([]),
    ]);
    headers = ["Device", "Browser", "Operating system", "Visitor records"];
    rows = devices.map((item, index) => ({ key: `${item.deviceType}:${item.browser}:${item.operatingSystem}:${index}`, cells: [item.deviceType ?? "Unknown", item.browser ?? "Unknown", item.operatingSystem ?? "Unknown", String(item._count._all)] }));
    shareItems = deviceTotals.map((item) => ({ label: item.deviceType ?? "Unknown", value: item._count._all }));
    const priorByDevice = new Map(priorDevices.map((item) => [item.deviceType ?? "Unknown", item._count._all]));
    breakdownComparisons = deviceTotals.map((item) => ({ label: item.deviceType ?? "Unknown", current: item._count._all, previous: priorByDevice.get(item.deviceType ?? "Unknown") ?? 0 }));
  } else if (section === "sources") {
    const [sources, sourceTotals, campaigns, priorSources] = await Promise.all([
      db.analyticsSession.groupBy({ by: ["source", "medium", "campaign"], where: { startedAt: { gte: from, lt: window.to } }, _count: { _all: true }, orderBy: { _count: { source: "desc" } }, take: 100 }),
      db.analyticsSession.groupBy({ by: ["source"], where: { startedAt: { gte: from, lt: window.to } }, _count: { _all: true }, orderBy: { _count: { source: "desc" } }, take: 8 }),
      db.analyticsCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, name: true, source: true, medium: true, campaign: true, targetPath: true, createdAt: true } }),
      retainedPrevious ? db.analyticsSession.groupBy({ by: ["source"], where: { startedAt: { gte: retainedPrevious.from, lt: retainedPrevious.to } }, _count: { _all: true } }) : Promise.resolve([]),
    ]);
    const campaignWhere = campaigns.length ? { OR: campaigns.map((item) => ({ source: item.source, medium: item.medium, campaign: item.campaign })) } : null;
    const duration = window.from ? window.to.getTime() - window.from.getTime() : 0;
    const previousFrom = window.from && duration > 0 && duration <= 366 * 24 * 60 * 60_000 ? new Date(window.from.getTime() - duration) : null;
    const [campaignStats, previousCampaignStats] = campaignWhere ? await Promise.all([
      db.analyticsSession.groupBy({ by: ["source", "medium", "campaign"], where: { startedAt: { gte: from, lt: window.to }, ...campaignWhere }, _count: { _all: true }, _sum: { pageViews: true, activeSeconds: true }, orderBy: { _count: { source: "desc" } }, take: campaigns.length }),
      previousFrom ? db.analyticsSession.groupBy({ by: ["source", "medium", "campaign"], where: { startedAt: { gte: previousFrom, lt: window.from! }, ...campaignWhere }, _count: { _all: true }, orderBy: { _count: { source: "desc" } }, take: campaigns.length }) : Promise.resolve([]),
    ]) : [[], []];
    const campaignKey = (source: string, medium: string | null, campaign: string | null) => JSON.stringify([source, medium ?? "", campaign ?? ""]);
    const stats = new Map(campaignStats.map((item) => [campaignKey(item.source, item.medium, item.campaign), { visits: item._count._all, pages: item._sum.pageViews ?? 0, activeSeconds: item._sum.activeSeconds ?? 0 }]));
    const previousStats = new Map(previousCampaignStats.map((item) => [campaignKey(item.source, item.medium, item.campaign), item._count._all]));
    const baseUrl = process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com";
    savedCampaigns = campaigns.map((item) => {
      const url = new URL(item.targetPath, baseUrl);
      url.searchParams.set("utm_source", item.source);
      url.searchParams.set("utm_medium", item.medium);
      url.searchParams.set("utm_campaign", item.campaign);
      const performance = stats.get(campaignKey(item.source, item.medium, item.campaign)) ?? { visits: 0, pages: 0, activeSeconds: 0 };
      const previousVisits = previousFrom ? previousStats.get(campaignKey(item.source, item.medium, item.campaign)) ?? 0 : null;
      return { id: item.id, name: item.name, url: url.toString(), ...performance, previousVisits, comparison: campaignSessionTrend(performance.visits, previousVisits), createdAt: fmt(item.createdAt) };
    });
    headers = ["Source", "Medium", "Campaign", "Sessions"];
    rows = sources.map((item, index) => ({ key: `${item.source}:${item.medium}:${item.campaign}:${index}`, cells: [item.source, item.medium ?? "Unknown", item.campaign ?? "—", String(item._count._all)] }));
    shareItems = sourceTotals.map((item) => ({ label: item.source, value: item._count._all }));
    const priorBySource = new Map(priorSources.map((item) => [item.source, item._count._all]));
    breakdownComparisons = sourceTotals.map((item) => ({ label: item.source, current: item._count._all, previous: priorBySource.get(item.source) ?? 0 }));
  } else if (section === "poems") {
    const poems = await db.analyticsPageView.groupBy({ by: ["poemId"], where: { category: "poem", poemId: { not: null }, arrivedAt: { gte: from, lt: window.to } }, _count: { _all: true }, _avg: { activeSeconds: true, maxScrollPercent: true }, orderBy: { _count: { poemId: "desc" } }, take: 100 });
    const poemIds = poems.map((row) => row.poemId).filter((id): id is string => Boolean(id));
    const poemTitles = poemIds.length ? await db.poem.findMany({ where: { id: { in: poemIds } }, select: { id: true, title: true } }) : [];
    const titles = new Map(poemTitles.map((poem) => [poem.id, poem.title]));
    headers = ["Poem", "Views", "Average active", "Average maximum scroll"];
    rows = poems.map((item) => ({ key: item.poemId ?? "unknown", href: `/admin/analytics/poems/${item.poemId}`, cells: [titles.get(item.poemId!) ?? "Removed poem", String(item._count._all), mins((item._avg.activeSeconds ?? 0) * 1000), `${Math.round(item._avg.maxScrollPercent ?? 0)}%`] }));
  } else if (section === "retention") {
    const period = { gte: from, lt: window.to };
    const cohortNow = new Date();
    const cohortFrom = new Date(Math.max(from.getTime(), cohortNow.getTime() - detailRetentionDays * 24 * 60 * 60_000));
    const [newVisitors, returningVisitors, sessions, uniqueRows, cohorts] = await Promise.all([
      db.analyticsVisitor.count({ where: { withdrawnAt: null, firstSeenAt: period } }),
      db.analyticsVisitor.count({ where: { withdrawnAt: null, firstSeenAt: { lt: from }, sessions: { some: { startedAt: period } } } }),
      db.analyticsSession.count({ where: { startedAt: period } }),
      db.analyticsSession.groupBy({ by: ["visitorId"], where: { startedAt: period }, orderBy: { visitorId: "asc" }, take: 10_000 }),
      db.$queryRaw<Array<{ week: string; size: bigint; mature7d: bigint; returned7d: bigint; mature30d: bigint; returned30d: bigint }>>`WITH cohort_visitors AS (
        SELECT visitor."id", visitor."firstSeenAt", DATE_TRUNC('week', visitor."firstSeenAt" AT TIME ZONE 'America/Toronto') AS cohort_week
        FROM "AnalyticsVisitor" AS visitor
        WHERE visitor."withdrawnAt" IS NULL AND visitor."firstSeenAt" >= ${cohortFrom} AND visitor."firstSeenAt" < ${window.to}
      )
      SELECT TO_CHAR(cohort_week, 'YYYY-MM-DD') AS week,
        COUNT(*)::bigint AS size,
        COUNT(*) FILTER (WHERE "firstSeenAt" + INTERVAL '7 days' <= ${cohortNow})::bigint AS "mature7d",
        COUNT(*) FILTER (WHERE "firstSeenAt" + INTERVAL '7 days' <= ${cohortNow} AND EXISTS (
          SELECT 1 FROM "AnalyticsSession" AS session WHERE session."visitorId" = cohort_visitors."id" AND session."startedAt" > cohort_visitors."firstSeenAt" AND session."startedAt" < cohort_visitors."firstSeenAt" + INTERVAL '7 days'
        ))::bigint AS "returned7d",
        COUNT(*) FILTER (WHERE "firstSeenAt" + INTERVAL '30 days' <= ${cohortNow})::bigint AS "mature30d",
        COUNT(*) FILTER (WHERE "firstSeenAt" + INTERVAL '30 days' <= ${cohortNow} AND EXISTS (
          SELECT 1 FROM "AnalyticsSession" AS session WHERE session."visitorId" = cohort_visitors."id" AND session."startedAt" > cohort_visitors."firstSeenAt" AND session."startedAt" < cohort_visitors."firstSeenAt" + INTERVAL '30 days'
        ))::bigint AS "returned30d"
      FROM cohort_visitors GROUP BY cohort_week ORDER BY cohort_week DESC LIMIT 12`,
    ]);
    retentionData = { newVisitors, returningVisitors, sessions, uniqueBrowserRefs: uniqueRows.length, cohorts: cohorts.map((row) => ({ week: row.week, size: Number(row.size), mature7d: Number(row.mature7d), returned7d: Number(row.returned7d), mature30d: Number(row.mature30d), returned30d: Number(row.returned30d) })) };
  } else if (section === "heatmap") {
    heatmapData = await db.$queryRaw<Array<{ weekday: number; hour: number; sessions: bigint; activeSeconds: bigint }>>`SELECT EXTRACT(ISODOW FROM ("startedAt" AT TIME ZONE 'America/Toronto'))::int AS weekday, EXTRACT(HOUR FROM ("startedAt" AT TIME ZONE 'America/Toronto'))::int AS hour, COUNT(*) AS sessions, COALESCE(SUM("activeSeconds"), 0) AS "activeSeconds" FROM "AnalyticsSession" WHERE "startedAt" >= ${from} AND "startedAt" < ${window.to} GROUP BY 1, 2 ORDER BY 1, 2`;
    readingWindow = bestHistoricalReadingWindow(heatmapData);
  } else if (section === "engagement") {
    const [counts, recent, likes, approvedComments, pendingComments, priorCounts, priorLikes, priorApprovedComments, priorPendingComments] = await Promise.all([
      db.analyticsEvent.groupBy({ by: ["type"], where: { occurredAt: { gte: from, lt: window.to } }, _count: { _all: true }, orderBy: { _count: { type: "desc" } }, take: 20 }),
      db.analyticsEvent.findMany({ where: { occurredAt: { gte: from, lt: window.to }, type: protectionType ?? { startsWith: "blocked_" } }, orderBy: { occurredAt: "desc" }, take: 20, select: { id: true, type: true, poemId: true, occurredAt: true } }),
      db.poemLike.count({ where: { createdAt: { gte: from, lt: window.to }, poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: window.to } } } }),
      db.poemComment.count({ where: { status: "APPROVED", createdAt: { gte: from, lt: window.to } } }),
      db.poemComment.count({ where: { status: "PENDING", createdAt: { gte: from, lt: window.to } } }),
      retainedPrevious ? db.analyticsEvent.groupBy({ by: ["type"], where: { occurredAt: { gte: retainedPrevious.from, lt: retainedPrevious.to } }, _count: { _all: true } }) : Promise.resolve([]),
      retainedPrevious ? db.poemLike.count({ where: { createdAt: { gte: retainedPrevious.from, lt: retainedPrevious.to }, poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: retainedPrevious.to } } } }) : Promise.resolve(0),
      retainedPrevious ? db.poemComment.count({ where: { status: "APPROVED", createdAt: { gte: retainedPrevious.from, lt: retainedPrevious.to } } }) : Promise.resolve(0),
      retainedPrevious ? db.poemComment.count({ where: { status: "PENDING", createdAt: { gte: retainedPrevious.from, lt: retainedPrevious.to } } }) : Promise.resolve(0),
    ]);
    engagementRows = [...counts.map((row) => ({ type: row.type, count: row._count._all })), { type: "poem_likes", count: likes }, { type: "approved_comments", count: approvedComments }, { type: "pending_comments", count: pendingComments }];
    if (retainedPrevious) {
      const priorByType = new Map(priorCounts.map((row) => [row.type, row._count._all]));
      breakdownComparisons = engagementRows.map((row) => ({ label: row.type, current: row.count, previous: row.type === "poem_likes" ? priorLikes : row.type === "approved_comments" ? priorApprovedComments : row.type === "pending_comments" ? priorPendingComments : priorByType.get(row.type) ?? 0 }));
    }
    const titles = recent.length ? await db.poem.findMany({ where: { id: { in: recent.map((item) => item.poemId).filter((id): id is string => id !== null) } }, select: { id: true, title: true, slug: true } }) : [];
    const poemById = new Map(titles.map((item) => [item.id, item]));
    protectionEvents = recent.map((item) => ({ id: item.id, type: item.type, title: poemById.get(item.poemId ?? "")?.title ?? "Removed poem", slug: poemById.get(item.poemId ?? "")?.slug ?? null, occurredAt: item.occurredAt }));
  }
  return <AdminShell title={data.title} admin={admin}>
    <div className="analytics-heading"><div><p className="eyebrow">Consent-based · {window.label}</p><h2>{data.title}</h2><p>{data.description}</p></div><div className="analytics-heading-actions"><form className="analytics-range"><label htmlFor="range">Period<select id="range" name="range" defaultValue={query.range ?? "30d"}><option value="24h">24 hours</option><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="7d">7 days</option><option value="14d">14 days</option><option value="30d">30 days</option><option value="90d">90 days</option><option value="week">This week</option><option value="last-week">Previous week</option><option value="month">This month</option><option value="last-month">Previous month</option><option value="year">This year</option><option value="last-year">Previous year</option><option value="all">All time</option><option value="custom">Custom</option></select></label><label htmlFor="from">From<input id="from" name="from" type="date" defaultValue={query.from} /></label><label htmlFor="to">Through<input id="to" name="to" type="date" defaultValue={query.to} /></label><button className="button secondary" type="submit">Apply</button></form>{section === "poems" && <Link className="button secondary" href="/admin/analytics/poems/compare">Compare poems</Link>}{section !== "settings" && <Link className="text-link" href="/admin/analytics">Overview</Link>}</div></div>
    {section === "settings" ? <section className="panel analytics-panel"><h3>Collection and retention</h3><p>Analytics starts only after a visitor opts in. The application does not collect IP addresses, city, ISP, or exact location. Visitors can change their choice from the site footer. Inactive sessions are closed after 30 minutes.</p><p>The current detailed-record policy is {detailRetentionDays} days. Changing the policy affects deletion on the scheduler’s next retention pass. Increasing it does not recover data already deleted.</p><AnalyticsSettingsForm initialRetentionDays={detailRetentionDays} /><p>Non-identifying Toronto-day count aggregates are archived before detail deletion. Aggregates do not preserve visitor identities or all source dimensions; administrator-managed data requests and detailed scheduler run history are not implemented.</p><Link className="text-link" href="/privacy#analytics-preferences">Read the visitor privacy notice</Link></section> : null}
    {section === "geography" && geoStatus ? <section className="panel analytics-panel"><h3>Local geographic database status</h3><p>These files are read-only and stay on the Poems host. A present file is not reported as valid until it is opened for a trusted lookup. No visitor addresses or location results are collected because the per-project ingress boundary has not been verified.</p><div className="analytics-list"><div className="analytics-list-row"><span>City database file</span><strong>{geoStatus.city.state === "present" ? `Present · ${geoStatus.city.ageDays} days old` : geoStatus.city.state === "stale" ? `Stale · ${geoStatus.city.ageDays} days old` : geoStatus.city.state === "invalid" ? "Invalid file type or size" : "Not installed"}</strong></div><div className="analytics-list-row"><span>ASN database file</span><strong>{geoStatus.asn.state === "present" ? `Present · ${geoStatus.asn.ageDays} days old` : geoStatus.asn.state === "stale" ? `Stale · ${geoStatus.asn.ageDays} days old` : geoStatus.asn.state === "invalid" ? "Invalid file type or size" : "Not installed"}</strong></div><div className="analytics-list-row"><span>Location collection</span><strong>Disabled · trusted origin boundary unavailable</strong></div></div></section> : null}
    {section === "retention" && retentionData && <><section className="analytics-metrics"><article className="analytics-metric"><span>New browser references</span><strong>{retentionData.newVisitors}</strong><small>First observed in this period</small></article><article className="analytics-metric"><span>Returning references</span><strong>{retentionData.returningVisitors}</strong><small>First observed before this period</small></article><article className="analytics-metric"><span>Estimated unique</span><strong>{retentionData.uniqueBrowserRefs}</strong><small>Distinct consented browser references</small></article><article className="analytics-metric"><span>Sessions</span><strong>{retentionData.sessions}</strong><small>Repeat visits can be affected by cookie settings</small></article></section><section className="panel analytics-panel"><h3>Weekly return cohorts</h3><p>Each cohort groups opted-in browser references by first observed week in Toronto. A return means a later consented session within the stated window. Rates use only references old enough to have completed that window, and available history is limited to the current {detailRetentionDays}-day detail retention policy.</p>{retentionData.cohorts.length ? <><div className="retention-cohort-charts"><AnalyticsBreakdownChart title="Returned within 7 days" description="Percentage of each mature cohort with a later consented session inside seven days. Immature cohorts are omitted." items={cohortReturnRates(retentionData.cohorts, 7)} unit="percent" /><AnalyticsBreakdownChart title="Returned within 30 days" description="Percentage of each mature cohort with a later consented session inside 30 days. Immature cohorts are omitted." items={cohortReturnRates(retentionData.cohorts, 30)} unit="percent" /></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>First observed week</th><th>References</th><th>7-day mature</th><th>Returned within 7 days</th><th>30-day mature</th><th>Returned within 30 days</th></tr></thead><tbody>{retentionData.cohorts.map((cohort) => <tr key={cohort.week}><td>{cohort.week}</td><td>{cohort.size}</td><td>{cohort.mature7d}</td><td>{cohort.mature7d ? `${cohort.returned7d} (${Math.round(cohort.returned7d / cohort.mature7d * 100)}%)` : "Not mature"}</td><td>{cohort.mature30d}</td><td>{cohort.mature30d ? `${cohort.returned30d} (${Math.round(cohort.returned30d / cohort.mature30d * 100)}%)` : "Not mature"}</td></tr>)}</tbody></table></div></> : <div className="analytics-empty"><Users aria-hidden /><strong>No cohort data in this period</strong><span>Cohorts appear after visitors opt in. No activity is backfilled.</span></div>}<p className="analytics-footnote">These are estimates, not people: consent withdrawal, cookie deletion, private browsing, and switching devices change observed returns. No IP-based identity matching is used.</p></section></>}
    {section === "heatmap" && <section className="panel analytics-panel"><h3>Sessions by Toronto weekday and hour</h3><p>Counts are based on recorded session start times. Empty means no recorded sessions in the selected period.</p>{heatmapData.length ? <div className="analytics-heatmap" role="img" aria-label="Session start activity heatmap by Toronto weekday and hour"><div className="heatmap-hours"><span />{Array.from({ length: 24 }, (_, hour) => <span key={hour}>{hour % 3 === 0 ? String(hour).padStart(2, "0") : ""}</span>)}</div>{[1, 2, 3, 4, 5, 6, 7].map((weekday) => <div className="heatmap-row" key={weekday}><strong>{["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][weekday]}</strong>{Array.from({ length: 24 }, (_, hour) => { const item = heatmapData.find((entry) => entry.weekday === weekday && entry.hour === hour); const count = Number(item?.sessions ?? 0); const max = Math.max(1, ...heatmapData.map((entry) => Number(entry.sessions))); return <span key={hour} title={`${["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][weekday]} ${String(hour).padStart(2, "0")}:00 · ${count} sessions`} style={{ opacity: count ? 0.22 + count / max * 0.78 : 0.08 }} />; })}</div>)}</div> : <div className="analytics-empty"><Activity aria-hidden /><strong>No sessions to chart</strong><span>Only starts from consented sessions are included.</span></div>}<p className="analytics-footnote">This shows session starts, not ongoing reader activity or best publication times.</p></section>}
    {section === "heatmap" && readingWindow && <aside className="panel analytics-panel"><h3>Historical reading window</h3><p>In the selected period, {readingWindow.weekday} at {String(readingWindow.hour).padStart(2, "0")}:00 Toronto time had the highest average measured active session time among hour-and-day slots with at least five consented sessions: {Math.floor(readingWindow.averageActiveSeconds / 60)} minutes from {readingWindow.sessions} sessions. {readingWindow.totalSessions} consented session starts were available overall.</p><p className="analytics-footnote">This describes past observed activity, not a forecast or a guarantee that publishing at this time will increase readership.</p></aside>}
    {section === "engagement" && <section className="panel analytics-panel"><h3>Recorded engagement signals</h3><p>Scroll milestones estimate page progress and do not prove a poem was read. Protection interactions are deduplicated per page and type. Reading, share, and protection events are recorded only after analytics consent. Poem likes and comment totals are counted separately because those actions do not require analytics consent; private message content and copied text are never sent.</p>{engagementRows.length ? <><AnalyticsBreakdownChart title="Measured engagement actions" description="Top measured actions for the selected period. Consent-based events and separately counted poem likes and comments are identified in the complete rows below." items={engagementRows.map((row) => ({ label: row.type.replaceAll("_", " "), value: row.count }))} unit="actions" /><div className="analytics-list">{engagementRows.map((row) => <div className="analytics-list-row" key={row.type}><span>{row.type.replaceAll("_", " ")}</span><strong>{row.count}</strong></div>)}</div></> : <div className="analytics-empty"><Activity aria-hidden /><strong>No engagement events recorded</strong><span>Consented scroll milestones and observable protection actions appear here.</span></div>}<h3 className="analytics-subheading">Recent protection interactions</h3><form className="analytics-filter-form"><label>Protection event<select name="protectionType" defaultValue={protectionType ?? ""}><option value="">All recorded protection events</option><option value="blocked_copy">Copy</option><option value="blocked_cut">Cut</option><option value="blocked_context_menu">Context menu</option><option value="blocked_drag">Drag</option><option value="blocked_print">Print</option><option value="blocked_save">Save</option></select></label><input type="hidden" name="range" value={query.range ?? "30d"} />{query.from && <input type="hidden" name="from" value={query.from} />}{query.to && <input type="hidden" name="to" value={query.to} />}<button className="button secondary" type="submit">Filter events</button></form>{protectionEvents.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Action</th><th>Poem</th><th>Time · Toronto</th></tr></thead><tbody>{protectionEvents.map((event) => <tr key={event.id}><td>{event.type.replace("blocked_", "").replaceAll("_", " ")}</td><td>{event.slug ? <Link className="text-link" href={`/poems/${event.slug}`}>{event.title}</Link> : event.title}</td><td>{fmt(event.occurredAt)}</td></tr>)}</tbody></table></div> : <p className="analytics-footnote">No protection interactions match this filter and period.</p>}</section>}
    {section === "reports" && <section className="panel analytics-panel"><h3>Aggregate reports</h3><p>Exports contain aggregate counts only, not individual visitor profiles or IP information. Spreadsheet formula characters are neutralized. PDF reports display the selected aggregate page, source, poem, country, device, engagement, or heatmap summary; archived records retain only the aggregate dimensions described in each report.</p><div className="analytics-report-links">{[["pages", "Page report"], ["poems", "Poem report"], ["sources", "Traffic source report"], ["countries", "Approximate country report"], ["devices", "Devices and browsers"], ["engagement", "Engagement report"], ["heatmap", "Reading activity heatmap"]].flatMap(([dataset, label]) => ["csv", "xlsx", "pdf"].map((format) => <a className="button secondary" href={`/api/admin/analytics/export?dataset=${dataset}&format=${format}&range=${encodeURIComponent(query.range ?? "30d")}${query.from ? `&from=${encodeURIComponent(query.from)}` : ""}${query.to ? `&to=${encodeURIComponent(query.to)}` : ""}`} key={`${dataset}:${format}`}>{label} · {format.toUpperCase()}</a>))}</div><p className="analytics-footnote">Page, poem, and source exports include equal-length previous-period totals where archived dimensions exist. Country, device, engagement, and heatmap histories are not retained in comparable daily dimensions. Detailed views are retention-bounded, exports contain no individual reader profiles, and scheduled/email report delivery is not implemented.</p></section>}
    {["devices", "sources", "engagement"].includes(section) && <section className="panel analytics-panel"><h3>Previous-period comparison</h3><p>{retainedPrevious ? "Current detail is compared with the equal-length preceding window. Device and source dimensions use consented retained records; engagement mixes consented events with separately counted likes and comments." : "A comparison is unavailable because the preceding equal-length detail window is outside configured retention or the selected period has no bounded start."}</p>{retainedPrevious && breakdownComparisons.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th scope="col">Measure</th><th scope="col">Current</th><th scope="col">Previous</th><th scope="col">Change</th></tr></thead><tbody>{breakdownComparisons.map((item) => <tr key={item.label}><td>{item.label.replaceAll("_", " ")}</td><td>{item.current}</td><td>{item.previous}</td><td>{percentChange(item.current, item.previous)}</td></tr>)}</tbody></table></div> : retainedPrevious ? <p className="analytics-footnote">No matching dimensions were recorded in either period.</p> : null}<p className="analytics-footnote">These detailed dimension comparisons do not use archives because the archive retains totals only for its documented aggregate dimensions. Visitor and engagement counts remain estimates with their stated consent and retention limits.</p></section>}
    {section === "sources" && <CampaignLinkBuilder baseUrl={process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com"} savedCampaigns={savedCampaigns} />}
    {section === "sessions" && <form className="analytics-filter-form"><label>Session or visitor reference<input name="q" defaultValue={sessionSearch} maxLength={32} placeholder="Search reference" /></label><label>Source<input name="source" defaultValue={sessionSource} maxLength={80} placeholder="Source classification" /></label><label>Browser<input name="browser" defaultValue={sessionBrowser} maxLength={32} placeholder="Browser category" /></label><label>Device<select name="device" defaultValue={sessionDevice ?? ""}><option value="">All devices</option><option value="mobile">Mobile</option><option value="tablet">Tablet</option><option value="desktop">Desktop</option></select></label><label>Minimum page views<input name="minPages" type="number" min="1" max="1000" step="1" defaultValue={sessionMinPages ?? ""} /></label><label>Minimum active minutes<input name="minMinutes" type="number" min="1" max="1440" step="1" defaultValue={sessionMinMinutes ?? ""} /></label><input type="hidden" name="range" value={query.range ?? "30d"} />{query.from && <input type="hidden" name="from" value={query.from} />}{query.to && <input type="hidden" name="to" value={query.to} />}<button className="button secondary" type="submit">Filter sessions</button></form>}
    {section === "visitors" && <form className="analytics-filter-form"><label>Visitor reference<input name="q" defaultValue={visitorSearch} maxLength={32} placeholder="Search reference" /></label><label>Country code<input name="country" defaultValue={visitorCountry} maxLength={2} placeholder="Unknown if unavailable" /></label><label>Browser<input name="browser" defaultValue={query.browser?.slice(0, 32)} maxLength={32} placeholder="Browser category" /></label><label>Device<select name="device" defaultValue={visitorDevice ?? ""}><option value="">All devices</option><option value="mobile">Mobile</option><option value="tablet">Tablet</option><option value="desktop">Desktop</option></select></label><label>Online<select name="online" defaultValue={query.online ?? ""}><option value="">Any status</option><option value="yes">Active within 5 min</option></select></label><input type="hidden" name="range" value={query.range ?? "30d"} />{query.from && <input type="hidden" name="from" value={query.from} />}{query.to && <input type="hidden" name="to" value={query.to} />}<button className="button secondary" type="submit">Filter visitors</button></form>}
    {rows.length ? <div className="panel analytics-panel">{section === "devices" || section === "sources" || section === "poems" ? <AnalyticsBreakdownChart title={section === "devices" ? "Recorded device sessions" : section === "sources" ? "Recorded traffic sessions" : "Most viewed poems"} description={`Top ${Math.min(rows.length, 10)} measured items for the selected period.`} items={rows.map((row) => ({ label: section === "devices" ? `${row.cells[0]} · ${row.cells[1]}` : section === "sources" ? `${row.cells[0]} · ${row.cells[1]}` : row.cells[0], value: Number(row.cells[section === "devices" ? 3 : section === "sources" ? 3 : 1]) }))} unit={section === "devices" ? "visitor records" : section === "sources" ? "sessions" : "views"} /> : null}{section === "devices" || section === "sources" ? <AnalyticsDonutChart title={section === "devices" ? "Device share" : "Traffic source share"} items={shareItems} unit={section === "devices" ? "visitor records" : "sessions"} /> : null}{section === "visitors" ? <><div className="visitor-card-list">{rows.map((row) => <article className="visitor-card" key={row.key}><h3><Link className="text-link" href={row.href!}>{row.cells[0]}</Link></h3>{headers.slice(1).map((header, index) => <p key={header}><span>{header}</span><strong>{row.cells[index + 1]}</strong></p>)}</article>)}</div><div className="visitor-desktop-table"><AnalyticsVisitorColumns headers={headers} rows={rows.map((row) => ({ key: row.key, cells: row.cells, href: row.href! }))} currentSort={visitorSort} direction={visitorDirection} query={{ range: query.range, from: query.from, to: query.to, q: query.q, country: query.country, device: query.device, browser: query.browser, online: query.online }} /></div></> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.key}>{row.cells.map((cell, index) => <td key={`${row.key}:${index}`}>{index === 0 && row.href ? <Link className="text-link" href={row.href}>{cell}</Link> : cell}</td>)}</tr>)}</tbody></table></div>}<p className="analytics-footnote">Showing {rows.length} rows · timestamps use America/Toronto · visitor references are pseudonymous.</p>{section === "visitors" && <nav className="analytics-pagination" aria-label="Visitor pages"><span>{visitorTotal} matching visitors</span>{visitorPage > 1 && <Link className="button secondary" href={visitorPaginationUrl(visitorPage - 1)}>Previous</Link>}{visitorPage * 50 < visitorTotal && <Link className="button secondary" href={visitorPaginationUrl(visitorPage + 1)}>Next</Link>}</nav>}</div> : !["settings", "retention", "heatmap", "engagement", "reports"].includes(section) ? <section className="panel analytics-empty"><Activity aria-hidden /><strong>No data in this period</strong><span>Activity before analytics consent is not reconstructed or backfilled.</span></section> : null}
    {(section === "pages" || section === "reading") && <section className="panel analytics-panel"><h3>Internal navigation flows</h3><p>Counts adjacent page opens within consented sessions in the selected period. These are internal routes only and do not imply the reader saw or understood the content.</p>{journeyFlows.length ? <><AnalyticsBreakdownChart title="Most frequent next pages" description="Top measured transitions between internal pages in the selected period." items={journeyFlows.map((flow) => ({ label: `${flow.fromPath} → ${flow.toPath}`, value: Number(flow.visits) }))} unit="transitions" /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>From</th><th>Next internal page</th><th>Transitions</th></tr></thead><tbody>{journeyFlows.map((flow) => <tr key={`${flow.fromPath}:${flow.toPath}`}><td>{flow.fromPath}</td><td>{flow.toPath.startsWith("/poems/") ? <Link className="text-link" href={flow.toPath}>{flow.toPath}</Link> : flow.toPath}</td><td>{Number(flow.visits)}</td></tr>)}</tbody></table></div></> : <div className="analytics-empty"><strong>No internal page transitions recorded</strong><span>Transitions appear from new consented page views and are never reconstructed.</span></div>}</section>}
    {section === "sessions" && <nav className="analytics-pagination" aria-label="Session pages"><span>{sessionTotal} matching sessions · showing up to 50</span>{sessionPage > 1 && <Link className="button secondary" href={sessionPageUrl(sessionPage - 1, query)}>Previous</Link>}{sessionPage * 50 < sessionTotal && <Link className="button secondary" href={sessionPageUrl(sessionPage + 1, query)}>Next</Link>}</nav>}
  </AdminShell>;
}

function fmt(value: Date) { return new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(value); }
function mins(milliseconds: number) { const seconds = Math.max(0, Math.floor(milliseconds / 1000)); return `${Math.floor(seconds / 60)}m ${seconds % 60}s`; }
function sessionPageUrl(page: number, query: { range?: string; from?: string; to?: string; q?: string; source?: string; device?: string; browser?: string; minPages?: string; minMinutes?: string }) {
  const params = new URLSearchParams({ page: String(page), range: query.range ?? "30d" });
  for (const key of ["from", "to", "q", "source", "device", "browser", "minPages", "minMinutes"] as const) if (query[key]) params.set(key, query[key]!);
  return `/admin/analytics/sessions?${params}`;
}
