import { db } from "@/lib/db";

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

function torontoDateStart(date: string): Date | null {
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
  const windows: Partial<Record<RangeKey, { from: Date; to: Date; label: string }>> = {
    "24h": { from: new Date(now.getTime() - day), to: now, label: "Last 24 hours" },
    today: { from: start, to: now, label: "Today · Toronto" },
    yesterday: { from: shiftTorontoDay(start, -1), to: start, label: "Yesterday · Toronto" },
    "7d": { from: new Date(now.getTime() - 7 * day), to: now, label: "Last 7 days" },
    "14d": { from: new Date(now.getTime() - 14 * day), to: now, label: "Last 14 days" },
    "30d": { from: new Date(now.getTime() - 30 * day), to: now, label: "Last 30 days" },
    "90d": { from: new Date(now.getTime() - 90 * day), to: now, label: "Last 90 days" },
    week: { from: new Date(start.getTime() - 6 * day), to: now, label: "This week · rolling 7 days" },
    "last-week": { from: new Date(start.getTime() - 13 * day), to: new Date(start.getTime() - 6 * day), label: "Previous week · 7 days" },
    month: { from: new Date(start.getTime() - 30 * day), to: now, label: "This month · rolling 30 days" },
    "last-month": { from: new Date(start.getTime() - 60 * day), to: new Date(start.getTime() - 30 * day), label: "Previous 30 days" },
    year: { from: new Date(start.getTime() - 365 * day), to: now, label: "Last 365 days" },
    "last-year": { from: new Date(start.getTime() - 730 * day), to: new Date(start.getTime() - 365 * day), label: "Previous 365 days" },
    all: { from: new Date(0), to: now, label: "All recorded time" },
  };
  return windows[key] ?? { from: new Date(now.getTime() - 30 * day), to: now, label: "Last 30 days" };
}

export async function analyticsOverview(from: Date | null, to: Date) {
  const range = { gte: from ?? new Date(0), lt: to };
  const liveSince = new Date(Date.now() - 60_000);
  const [visitors, visitorsToday, sessions, pageViews, poemViews, live, activeSeconds, averageSessionActive, newVisitors, returningVisitors, completedPoemViews, sources, pages, countries, poems, days, collections] = await Promise.all([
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
    db.$queryRaw<Array<{ label: string; views: bigint }>>`SELECT TO_CHAR(DATE_TRUNC('day', "arrivedAt" AT TIME ZONE 'America/Toronto'), 'Mon DD') AS label, COUNT(*) AS views FROM "AnalyticsPageView" WHERE "arrivedAt" >= ${from ?? new Date(0)} AND "arrivedAt" < ${to} GROUP BY 1 ORDER BY MIN("arrivedAt") ASC`,
    db.analyticsPageView.groupBy({ by: ["path", "title"], where: { category: "collection", arrivedAt: range }, _count: { _all: true }, orderBy: { _count: { path: "desc" } }, take: 1 }),
  ]);
  const poemIds = poems.map((entry) => entry.poemId).filter((value): value is string => Boolean(value));
  const poemRecords = poemIds.length ? await db.poem.findMany({ where: { id: { in: poemIds } }, select: { id: true, title: true, slug: true } }) : [];
  const poemMap = new Map(poemRecords.map((poem) => [poem.id, poem]));
  return {
    totals: {
      visitors, visitorsToday, sessions, pageViews, poemViews, live,
      activeSeconds: activeSeconds._sum.activeSeconds ?? 0,
      averageSessionActiveSeconds: Math.round(averageSessionActive._avg.activeSeconds ?? 0),
      pagesPerSession: sessions ? Math.round((pageViews / sessions) * 10) / 10 : null,
      newVisitors,
      returningVisitors,
      scrollCompletionRate: poemViews ? Math.min(100, Math.round((completedPoemViews / poemViews) * 100)) : null,
    },
    sources: sources.map((row) => ({ name: row.source, count: row._count._all })),
    pages: pages.map((row) => ({ path: row.path, title: row.title, category: row.category, views: row._count._all, activeSeconds: row._sum.activeSeconds ?? 0 })),
    countries: countries.map((row) => ({ code: row.countryCode ?? "Unknown", count: row._count._all })),
    topCollection: collections[0] ? { title: collections[0].title, path: collections[0].path, views: collections[0]._count._all } : null,
    poems: poems.map((row) => ({ id: row.poemId!, title: poemMap.get(row.poemId!)?.title ?? "Removed poem", slug: poemMap.get(row.poemId!)?.slug ?? "", views: row._count._all, averageActiveSeconds: Math.round(row._avg.activeSeconds ?? 0), averageScroll: Math.round(row._avg.maxScrollPercent ?? 0) })),
    daily: days.map((item) => ({ label: item.label, views: Number(item.views) })),
  };
}

export async function analyticsComparison(from: Date | null, to: Date) {
  if (!from) return null;
  const duration = to.getTime() - from.getTime();
  if (duration <= 0 || duration > 366 * 24 * 60 * 60 * 1000) return null;
  const previousFrom = new Date(from.getTime() - duration);
  const previous = { gte: previousFrom, lt: from };
  const [visitors, sessions, pageViews] = await Promise.all([
    db.analyticsVisitor.count({ where: { withdrawnAt: null, lastSeenAt: previous } }),
    db.analyticsSession.count({ where: { startedAt: previous } }),
    db.analyticsPageView.count({ where: { arrivedAt: previous } }),
  ]);
  return { visitors, sessions, pageViews };
}
