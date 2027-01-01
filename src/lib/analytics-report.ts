import { db } from "@/lib/db";
import { analyticsAggregateDayRange } from "@/lib/analytics-aggregate-dates";
import { mergeRetainedAndArchived, uniqueComparisonIsComplete } from "@/lib/analytics-comparison";
import { analyticsDetailRetentionDays } from "@/lib/analytics-retention";

export type RangeKey = "24h" | "today" | "yesterday" | "7d" | "14d" | "30d" | "90d" | "week" | "last-week" | "month" | "last-month" | "year" | "last-year" | "all";

function torontoDayStart(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  // Resolve local midnight through Intl, including daylight-saving transitions.
  const date = `${part("year")}-${part("month")}-${part("day")}`;
  let guess = new Date(`${date}T00:00:00Z`);
  for (let i = 0; i < 3; i++) {
    const local = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(guess);
    const text = `${local.find((p) => p.type === "year")?.value}-${local.find((p) => p.type === "month")?.value}-${local.find((p) => p.type === "day")?.value}T${local.find((p) => p.type === "hour")?.value}:${local.find((p) => p.type === "minute")?.value}:00`;
    const [localDate, localTime] = text.split("T");
    const [ly, lm, ld] = localDate.split("-").map(Number);
    const [lh, lmin] = localTime.split(":").map(Number);
    const [dy, dm, dd] = date.split("-").map(Number);
    const delta = Date.UTC(dy, dm - 1, dd, 0, 0) - Date.UTC(ly, lm - 1, ld, lh, lmin);
    guess = new Date(guess.getTime() + delta);
  }
  return guess;
}

export function torontoDateStart(date: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return null;
  const [year, month, day] = date.split("-").map(Number);
  const roundTrip = new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
  if (roundTrip !== date) return null;
  let guess = new Date(`${date}T00:00:00Z`);
  for (let i = 0; i < 3; i++) {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(guess);
    const local = ["year", "month", "day", "hour", "minute"].map((type) => parts.find((part) => part.type === type)?.value ?? "00");
    const [ly, lm, ld, lh, lmin] = local.map(Number);
    const delta = Date.UTC(year, month - 1, day, 0, 0) - Date.UTC(ly, lm - 1, ld, lh, lmin);
    guess = new Date(guess.getTime() + delta);
  }
  return guess;
}

function shiftTorontoDay(dayStart: Date, amount: number) {
  const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(dayStart);
  const next = new Date(Date.parse(`${localDate}T00:00:00Z`) + amount * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return torontoDateStart(next) ?? dayStart;
}

function torontoDateText(value: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}-${parts.find((part) => part.type === "day")?.value}`;
}

function shiftLocalDate(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function shiftLocalMonth(date: string, months: number) {
  const [year, month] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10);
}

export function analyticsWindow(range: string | undefined, now = new Date(), customFrom?: string, customTo?: string): { from: Date | null; to: Date; label: string } {
  if (range === "custom") {
    const from = customFrom ? torontoDateStart(customFrom) : null;
    const endText = customTo && torontoDateStart(customTo) ? new Date(Date.parse(`${customTo}T00:00:00Z`) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10) : null;
    const to = endText ? torontoDateStart(endText) : null;
    if (from && to && from < to && to.getTime() - from.getTime() <= 366 * 24 * 60 * 60 * 1000) return { from, to, label: `${customFrom} to ${customTo} · Toronto` };
  }
  const key = (range ?? "30d") as RangeKey;
  const start = torontoDayStart(now);
  const day = 86_400_000;
  const localDate = torontoDateText(now);
  const [localYear, localMonth, localDay] = localDate.split("-").map(Number);
  const monday = shiftLocalDate(localDate, -((new Date(Date.UTC(localYear, localMonth - 1, localDay)).getUTCDay() + 6) % 7));
  const mondayStart = torontoDateStart(monday) ?? start;
  const monthStart = torontoDateStart(`${localYear}-${String(localMonth).padStart(2, "0")}-01`) ?? start;
  const previousMonthStart = torontoDateStart(shiftLocalMonth(`${localYear}-${String(localMonth).padStart(2, "0")}-01`, -1)) ?? monthStart;
  const yearStart = torontoDateStart(`${localYear}-01-01`) ?? start;
  const previousYearStart = torontoDateStart(`${localYear - 1}-01-01`) ?? yearStart;
  const windows: Partial<Record<RangeKey, { from: Date; to: Date; label: string }>> = {
    "24h": { from: new Date(now.getTime() - day), to: now, label: "Last 24 hours" },
    today: { from: start, to: now, label: "Today · Toronto" },
    yesterday: { from: shiftTorontoDay(start, -1), to: start, label: "Yesterday · Toronto" },
    "7d": { from: new Date(now.getTime() - 7 * day), to: now, label: "Last 7 days" },
    "14d": { from: new Date(now.getTime() - 14 * day), to: now, label: "Last 14 days" },
    "30d": { from: new Date(now.getTime() - 30 * day), to: now, label: "Last 30 days" },
    "90d": { from: new Date(now.getTime() - 90 * day), to: now, label: "Last 90 days" },
    week: { from: mondayStart, to: now, label: "This week · Toronto" },
    "last-week": { from: torontoDateStart(shiftLocalDate(monday, -7)) ?? mondayStart, to: mondayStart, label: "Previous week · Toronto" },
    month: { from: monthStart, to: now, label: "This month · Toronto" },
    "last-month": { from: previousMonthStart, to: monthStart, label: "Previous month · Toronto" },
    year: { from: yearStart, to: now, label: "This year · Toronto" },
    "last-year": { from: previousYearStart, to: yearStart, label: "Previous year · Toronto" },
    all: { from: new Date(0), to: now, label: "All recorded time" },
  };
  return windows[key] ?? { from: new Date(now.getTime() - 30 * day), to: now, label: "Last 30 days" };
}

export async function analyticsOverview(from: Date | null, to: Date) {
  const range = { gte: from ?? new Date(0), lt: to };
  const aggregateDays = analyticsAggregateDayRange(from, to);
  const liveSince = new Date(Date.now() - 60_000);
  const [visitors, visitorsToday, sessions, pageViews, poemViews, live, activeSeconds, averageSessionActive, newVisitors, returningVisitors, completedPoemViews, sources, pages, countries, poems, days, collections, archived, archivedSources, archivedCollections, archivedDays, sessionDays, archivedSessionDays, likes, approvedComments, consentedShares] = await Promise.all([
    db.analyticsVisitor.count({ where: { withdrawnAt: null, lastSeenAt: range } }),
    db.analyticsVisitor.count({ where: { withdrawnAt: null, lastSeenAt: { gte: torontoDayStart(new Date()), lt: to } } }),
    db.analyticsSession.count({ where: { startedAt: range } }),
    db.analyticsPageView.count({ where: { arrivedAt: range } }),
    db.analyticsPageView.count({ where: { arrivedAt: range, category: "poem" } }),
    db.analyticsSession.count({ where: { lastActiveAt: { gte: liveSince }, endedAt: null } }),
    db.analyticsSession.aggregate({ where: { startedAt: range }, _sum: { activeSeconds: true } }),
    db.analyticsSession.aggregate({ where: { startedAt: range }, _avg: { activeSeconds: true } }),
    db.analyticsVisitor.count({ where: { withdrawnAt: null, firstSeenAt: range } }),
    from ? db.analyticsVisitor.count({ where: { withdrawnAt: null, firstSeenAt: { lt: from }, sessions: { some: { startedAt: range } } } }) : Promise.resolve(0),
    db.analyticsEvent.count({ where: { type: "scroll_100", poemId: { not: null }, occurredAt: range } }),
    db.analyticsSession.groupBy({ by: ["source"], where: { startedAt: range }, _count: { _all: true }, orderBy: { _count: { source: "desc" } }, take: 8 }),
    db.analyticsPageView.groupBy({ by: ["path", "title", "category"], where: { arrivedAt: range }, _count: { _all: true }, _sum: { activeSeconds: true }, orderBy: { _count: { path: "desc" } }, take: 10 }),
    db.analyticsVisitor.groupBy({ by: ["countryCode"], where: { withdrawnAt: null, lastSeenAt: range, countryCode: { not: null } }, _count: { _all: true }, orderBy: { _count: { countryCode: "desc" } }, take: 8 }),
    db.analyticsPageView.groupBy({ by: ["poemId"], where: { category: "poem", arrivedAt: range, poemId: { not: null } }, _count: { _all: true }, _avg: { activeSeconds: true, maxScrollPercent: true }, orderBy: { _count: { poemId: "desc" } }, take: 10 }),
    db.$queryRaw<Array<{ label: string; views: bigint }>>`SELECT TO_CHAR(DATE_TRUNC('day', "arrivedAt" AT TIME ZONE 'America/Toronto'), 'YYYY-MM-DD') AS label, COUNT(*) AS views FROM "AnalyticsPageView" WHERE "arrivedAt" >= ${from ?? new Date(0)} AND "arrivedAt" < ${to} GROUP BY 1 ORDER BY MIN("arrivedAt") ASC`,
    db.analyticsPageView.groupBy({ by: ["path", "title"], where: { category: "collection", arrivedAt: range }, _count: { _all: true }, orderBy: { _count: { path: "desc" } }, take: 1 }),
    db.analyticsDailyAggregate.groupBy({ by: ["kind"], where: { day: aggregateDays }, _sum: { count: true, activeSeconds: true } }),
    db.analyticsDailyAggregate.groupBy({ by: ["dimensionKey"], where: { kind: "source", day: aggregateDays }, _sum: { count: true }, orderBy: { dimensionKey: "asc" }, take: 500 }),
    db.analyticsDailyAggregate.groupBy({ by: ["dimensionKey"], where: { kind: "page", dimensionKey: { startsWith: "/collections/" }, day: aggregateDays }, _sum: { count: true }, orderBy: { dimensionKey: "asc" }, take: 500 }),
    db.analyticsDailyAggregate.groupBy({ by: ["day"], where: { kind: "page", day: aggregateDays }, _sum: { count: true }, orderBy: { day: "asc" } }),
    db.$queryRaw<Array<{ label: string; count: bigint }>>`SELECT TO_CHAR(DATE_TRUNC('day', "startedAt" AT TIME ZONE 'America/Toronto'), 'YYYY-MM-DD') AS label, COUNT(*) AS count FROM "AnalyticsSession" WHERE "startedAt" >= ${from ?? new Date(0)} AND "startedAt" < ${to} GROUP BY 1 ORDER BY MIN("startedAt") ASC`,
    db.analyticsDailyAggregate.groupBy({ by: ["day"], where: { kind: "source", day: aggregateDays }, _sum: { count: true }, orderBy: { day: "asc" } }),
    db.poemLike.count({ where: { createdAt: range } }),
    db.poemComment.count({ where: { status: "APPROVED", createdAt: range } }),
    db.analyticsEvent.count({ where: { type: "share_link", occurredAt: range } }),
  ]);
  const archivedByKind = new Map(archived.map((item) => [item.kind, { count: Number(item._sum.count ?? BigInt(0)), activeSeconds: Number(item._sum.activeSeconds ?? BigInt(0)) }]));
  const archivedPageViews = archivedByKind.get("page")?.count ?? 0;
  const archivedPoemViews = archivedByKind.get("poem")?.count ?? 0;
  const archivedSessions = archivedByKind.get("source")?.count ?? 0;
  const archivedActiveSeconds = archivedByKind.get("source")?.activeSeconds ?? 0;
  const archivedCompletions = archivedByKind.get("completion")?.count ?? 0;
  const totalSessions = sessions + archivedSessions;
  const totalPageViews = pageViews + archivedPageViews;
  const totalPoemViews = poemViews + archivedPoemViews;
  const sourceCounts = new Map<string, number>();
  for (const row of sources) sourceCounts.set(row.source, (sourceCounts.get(row.source) ?? 0) + row._count._all);
  for (const row of archivedSources) sourceCounts.set(row.dimensionKey, (sourceCounts.get(row.dimensionKey) ?? 0) + Number(row._sum.count ?? BigInt(0)));
  const combinedSources = [...sourceCounts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 8);
  const collectionCounts = new Map<string, { title: string; path: string; views: number }>();
  for (const row of collections) collectionCounts.set(row.path, { title: row.title, path: row.path, views: row._count._all });
  for (const row of archivedCollections) {
    const slug = row.dimensionKey.slice("/collections/".length).split("/", 1)[0];
    if (!slug) continue;
    const current = collectionCounts.get(row.dimensionKey);
    collectionCounts.set(row.dimensionKey, { title: current?.title ?? slug, path: row.dimensionKey, views: (current?.views ?? 0) + Number(row._sum.count ?? BigInt(0)) });
  }
  const topCollection = [...collectionCounts.values()].sort((a, b) => b.views - a.views)[0] ?? null;
  const dailyCounts = new Map(days.map((item) => [item.label, Number(item.views)]));
  for (const item of archivedDays) {
    const label = item.day.toISOString().slice(0, 10);
    dailyCounts.set(label, (dailyCounts.get(label) ?? 0) + Number(item._sum.count ?? BigInt(0)));
  }
  const dailySessionCounts = new Map(sessionDays.map((item) => [item.label, Number(item.count)]));
  for (const item of archivedSessionDays) {
    const label = item.day.toISOString().slice(0, 10);
    dailySessionCounts.set(label, (dailySessionCounts.get(label) ?? 0) + Number(item._sum.count ?? BigInt(0)));
  }
  const poemIds = poems.map((entry) => entry.poemId).filter((value): value is string => Boolean(value));
  const poemRecords = poemIds.length ? await db.poem.findMany({ where: { id: { in: poemIds } }, select: { id: true, title: true, slug: true } }) : [];
  const poemMap = new Map(poemRecords.map((poem) => [poem.id, poem]));
  return {
    totals: {
      visitors, visitorsToday, sessions: totalSessions, pageViews: totalPageViews, poemViews: totalPoemViews, live,
      activeSeconds: (activeSeconds._sum.activeSeconds ?? 0) + archivedActiveSeconds,
      averageSessionActiveSeconds: totalSessions ? Math.round(((averageSessionActive._avg.activeSeconds ?? 0) * sessions + archivedActiveSeconds) / totalSessions) : 0,
      pagesPerSession: totalSessions ? Math.round((totalPageViews / totalSessions) * 10) / 10 : null,
      newVisitors,
      returningVisitors,
      scrollCompletionRate: totalPoemViews ? Math.min(100, Math.round(((completedPoemViews + archivedCompletions) / totalPoemViews) * 100)) : null,
      likes,
      approvedComments,
      consentedShares,
    },
    sources: combinedSources,
    pages: pages.map((row) => ({ path: row.path, title: row.title, category: row.category, views: row._count._all, activeSeconds: row._sum.activeSeconds ?? 0 })),
    countries: countries.map((row) => ({ code: row.countryCode ?? "Unknown", count: row._count._all })),
    topCollection,
    poems: poems.map((row) => ({ id: row.poemId!, title: poemMap.get(row.poemId!)?.title ?? "Removed poem", slug: poemMap.get(row.poemId!)?.slug ?? "", views: row._count._all, averageActiveSeconds: Math.round(row._avg.activeSeconds ?? 0), averageScroll: Math.round(row._avg.maxScrollPercent ?? 0) })),
    daily: [...new Set([...dailyCounts.keys(), ...dailySessionCounts.keys()])].sort((a, b) => a.localeCompare(b)).map((label) => ({ label, views: dailyCounts.get(label) ?? 0, sessions: dailySessionCounts.get(label) ?? 0 })),
  };
}

export async function analyticsComparison(from: Date | null, to: Date) {
  if (!from) return null;
  const duration = to.getTime() - from.getTime();
  if (duration <= 0 || duration > 366 * 24 * 60 * 60 * 1000) return null;
  const previousFrom = new Date(from.getTime() - duration);
  const previous = { gte: previousFrom, lt: from };
  const aggregateDays = analyticsAggregateDayRange(previousFrom, from);
  const [visitors, sessions, pageViews, poemViews, activeSeconds, completions, archived] = await Promise.all([
    db.analyticsVisitor.count({ where: { withdrawnAt: null, lastSeenAt: previous } }),
    db.analyticsSession.count({ where: { startedAt: previous } }),
    db.analyticsPageView.count({ where: { arrivedAt: previous } }),
    db.analyticsPageView.count({ where: { arrivedAt: previous, category: "poem" } }),
    db.analyticsSession.aggregate({ where: { startedAt: previous }, _sum: { activeSeconds: true } }),
    db.analyticsEvent.count({ where: { type: "scroll_100", poemId: { not: null }, occurredAt: previous } }),
    db.analyticsDailyAggregate.groupBy({ by: ["kind"], where: { day: aggregateDays }, _sum: { count: true, activeSeconds: true } }),
  ]);
  const archivedByKind = new Map(archived.map((item) => [item.kind, {
    count: Number(item._sum.count ?? BigInt(0)),
    activeSeconds: Number(item._sum.activeSeconds ?? BigInt(0)),
  }]));
  const days = analyticsDetailRetentionDays((await db.analyticsSetting.findUnique({ where: { key: "detail_retention_days" }, select: { value: true } }))?.value);
  const retentionCutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return {
    visitors: uniqueComparisonIsComplete(previousFrom, retentionCutoff) ? visitors : undefined,
    sessions: mergeRetainedAndArchived(sessions, archivedByKind.get("source")?.count ?? 0),
    pageViews: mergeRetainedAndArchived(pageViews, archivedByKind.get("page")?.count ?? 0),
    poemViews: mergeRetainedAndArchived(poemViews, archivedByKind.get("poem")?.count ?? 0),
    activeSeconds: mergeRetainedAndArchived(activeSeconds._sum.activeSeconds ?? 0, archivedByKind.get("source")?.activeSeconds ?? 0),
    completions: mergeRetainedAndArchived(completions, archivedByKind.get("completion")?.count ?? 0),
  };
}
