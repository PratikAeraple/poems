import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { analyticsWindow } from "@/lib/analytics-report";
import { analyticsAggregateDayRange } from "@/lib/analytics-aggregate-dates";
import { analyticsCsv } from "@/lib/analytics-csv";
import { analyticsPdf, analyticsXlsx } from "@/lib/analytics-exports";
import { percentChange, previousPeriodWindow } from "@/lib/analytics-comparison";
import { analyticsDetailRetentionDays } from "@/lib/analytics-retention";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const url = new URL(request.url);
  const dataset = url.searchParams.get("dataset") ?? "pages";
  if (!["pages", "sources", "poems", "countries", "devices", "engagement", "heatmap"].includes(dataset)) return NextResponse.json({ error: "unsupported_report" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const format = url.searchParams.get("format") ?? "csv";
  if (!["csv", "xlsx", "pdf"].includes(format)) return NextResponse.json({ error: "unsupported_format" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const range = analyticsWindow(url.searchParams.get("range") ?? undefined, new Date(), url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ?? undefined);
  const where = { gte: range.from ?? new Date(0), lt: range.to };
  const aggregateDays = analyticsAggregateDayRange(range.from, range.to);
  let rows: Array<Array<string | number>>;
  if (dataset === "pages") {
    const [result, archived] = await Promise.all([
      db.analyticsPageView.groupBy({ by: ["path", "title", "category"], where: { arrivedAt: where }, _count: { _all: true }, _sum: { activeSeconds: true }, _avg: { maxScrollPercent: true }, orderBy: { _count: { path: "desc" } }, take: 5000 }),
      db.analyticsDailyAggregate.groupBy({ by: ["dimensionKey"], where: { kind: "page", day: aggregateDays }, _sum: { count: true, activeSeconds: true }, orderBy: { dimensionKey: "asc" }, take: 5000 }),
    ]);
    const merged = new Map<string, { title: string; path: string; category: string; views: number; activeSeconds: number; scrollTotal: number; scrollCount: number }>();
    for (const item of result) merged.set(item.path, { title: item.title, path: item.path, category: item.category, views: item._count._all, activeSeconds: item._sum.activeSeconds ?? 0, scrollTotal: (item._avg.maxScrollPercent ?? 0) * item._count._all, scrollCount: item._count._all });
    for (const item of archived) {
      const row = merged.get(item.dimensionKey) ?? { title: item.dimensionKey, path: item.dimensionKey, category: "archived aggregate", views: 0, activeSeconds: 0, scrollTotal: 0, scrollCount: 0 };
      row.views += Number(item._sum.count ?? BigInt(0)); row.activeSeconds += Number(item._sum.activeSeconds ?? BigInt(0)); merged.set(item.dimensionKey, row);
    }
    rows = [["Page title", "Path", "Category", "Views", "Active seconds", "Average maximum scroll percent"], ...[...merged.values()].sort((a, b) => b.views - a.views).slice(0, 5000).map((item) => [item.title, item.path, item.category, item.views, item.activeSeconds, item.scrollCount ? Math.round(item.scrollTotal / item.scrollCount) : ""])];
  } else if (dataset === "sources") {
    const [result, archived] = await Promise.all([
      db.analyticsSession.groupBy({ by: ["source", "medium", "campaign"], where: { startedAt: where }, _count: { _all: true }, orderBy: { _count: { source: "desc" } }, take: 5000 }),
      db.analyticsDailyAggregate.groupBy({ by: ["dimensionKey"], where: { kind: "source", day: aggregateDays }, _sum: { count: true }, orderBy: { dimensionKey: "asc" }, take: 5000 }),
    ]);
    const merged = new Map<string, { source: string; medium: string; campaign: string; sessions: number }>();
    for (const item of result) merged.set(`${item.source}\0${item.medium ?? ""}\0${item.campaign ?? ""}`, { source: item.source, medium: item.medium ?? "", campaign: item.campaign ?? "", sessions: item._count._all });
    for (const item of archived) {
      const key = `${item.dimensionKey}\0\0`;
      const row = merged.get(key) ?? { source: item.dimensionKey, medium: "", campaign: "", sessions: 0 };
      row.sessions += Number(item._sum.count ?? BigInt(0)); merged.set(key, row);
    }
    rows = [["Source", "Medium", "Campaign", "Sessions"], ...[...merged.values()].sort((a, b) => b.sessions - a.sessions).slice(0, 5000).map((item) => [item.source, item.medium, item.campaign, item.sessions])];
  } else if (dataset === "countries") {
    const result = await db.analyticsVisitor.groupBy({ by: ["countryCode"], where: { withdrawnAt: null, lastSeenAt: where, countryCode: { not: null } }, _count: { _all: true }, orderBy: { _count: { countryCode: "desc" } }, take: 5000 });
    rows = [["Approximate country code", "Visitor records"], ...result.map((item) => [item.countryCode ?? "Unknown", item._count._all])];
  } else if (dataset === "devices") {
    const result = await db.analyticsVisitor.groupBy({ by: ["deviceType", "browser", "operatingSystem"], where: { withdrawnAt: null, lastSeenAt: where }, _count: { _all: true }, orderBy: { _count: { deviceType: "desc" } }, take: 5000 });
    rows = [["Device category", "Browser", "Operating system", "Visitor records"], ...result.map((item) => [item.deviceType ?? "Unknown", item.browser ?? "Unknown", item.operatingSystem ?? "Unknown", item._count._all])];
  } else if (dataset === "engagement") {
    const [events, likes, comments] = await Promise.all([
      db.analyticsEvent.groupBy({ by: ["type"], where: { occurredAt: where }, _count: { _all: true }, orderBy: { _count: { type: "desc" } }, take: 100 }),
      db.poemLike.count({ where: { createdAt: where } }),
      db.poemComment.count({ where: { status: "APPROVED", createdAt: where } }),
    ]);
    rows = [["Measured action", "Count", "Collection note"], ...events.map((item) => [item.type, item._count._all, "Only consented analytics events"]), ["Poem likes", likes, "Separate site action; does not require analytics consent"], ["Approved comments", comments, "Public approved records only"]];
  } else if (dataset === "heatmap") {
    const result = await db.$queryRaw<Array<{ weekday: number; hour: number; sessions: bigint; activeSeconds: bigint }>>`SELECT EXTRACT(ISODOW FROM (session."startedAt" AT TIME ZONE 'America/Toronto'))::int AS weekday, EXTRACT(HOUR FROM (session."startedAt" AT TIME ZONE 'America/Toronto'))::int AS hour, COUNT(*) AS sessions, COALESCE(SUM(session."activeSeconds"), 0) AS "activeSeconds" FROM "AnalyticsSession" AS session INNER JOIN "AnalyticsVisitor" AS visitor ON visitor.id = session."visitorId" WHERE visitor."withdrawnAt" IS NULL AND session."startedAt" >= ${where.gte} AND session."startedAt" < ${where.lt} GROUP BY 1, 2 ORDER BY 1, 2`;
    rows = [["Toronto weekday number · Monday=1", "Toronto hour", "Consented session starts", "Measured active seconds"], ...result.map((item) => [item.weekday, item.hour, Number(item.sessions), Number(item.activeSeconds)])];
  } else {
    const [result, archived, currentCompletions, archiveCompletions] = await Promise.all([
      db.analyticsPageView.groupBy({ by: ["poemId"], where: { category: "poem", poemId: { not: null }, arrivedAt: where }, _count: { _all: true }, _sum: { activeSeconds: true }, _avg: { maxScrollPercent: true }, orderBy: { _count: { poemId: "desc" } }, take: 5000 }),
      db.analyticsDailyAggregate.groupBy({ by: ["dimensionKey"], where: { kind: "poem", day: aggregateDays }, _sum: { count: true, activeSeconds: true }, orderBy: { dimensionKey: "asc" }, take: 5000 }),
      db.analyticsEvent.groupBy({ by: ["poemId"], where: { type: "scroll_100", poemId: { not: null }, occurredAt: where }, _count: { _all: true } }),
      db.analyticsDailyAggregate.groupBy({ by: ["dimensionKey"], where: { kind: "completion", day: aggregateDays }, _sum: { count: true }, orderBy: { dimensionKey: "asc" }, take: 5000 }),
    ]);
    const merged = new Map<string, { views: number; activeSeconds: number; scrollTotal: number; scrollCount: number; completions: number }>();
    for (const item of result) if (item.poemId) merged.set(item.poemId, { views: item._count._all, activeSeconds: item._sum.activeSeconds ?? 0, scrollTotal: (item._avg.maxScrollPercent ?? 0) * item._count._all, scrollCount: item._count._all, completions: 0 });
    for (const item of archived) {
      const row = merged.get(item.dimensionKey) ?? { views: 0, activeSeconds: 0, scrollTotal: 0, scrollCount: 0, completions: 0 };
      row.views += Number(item._sum.count ?? BigInt(0)); row.activeSeconds += Number(item._sum.activeSeconds ?? BigInt(0)); merged.set(item.dimensionKey, row);
    }
    for (const item of currentCompletions) if (item.poemId) {
      const row = merged.get(item.poemId) ?? { views: 0, activeSeconds: 0, scrollTotal: 0, scrollCount: 0, completions: 0 };
      row.completions += item._count._all; merged.set(item.poemId, row);
    }
    for (const item of archiveCompletions) {
      const row = merged.get(item.dimensionKey) ?? { views: 0, activeSeconds: 0, scrollTotal: 0, scrollCount: 0, completions: 0 };
      row.completions += Number(item._sum.count ?? BigInt(0)); merged.set(item.dimensionKey, row);
    }
    const ids = [...merged.keys()];
    const poems = ids.length ? await db.poem.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } }) : [];
    const titles = new Map(poems.map((poem) => [poem.id, poem.title]));
    rows = [["Poem title", "Views", "Active seconds", "Average maximum scroll percent", "Completion milestones"], ...[...merged.entries()].sort((a, b) => b[1].views - a[1].views).slice(0, 5000).map(([id, item]) => [titles.get(id) ?? "Removed poem", item.views, item.activeSeconds, item.scrollCount ? Math.round(item.scrollTotal / item.scrollCount) : "", item.completions])];
  }
  const previous = previousPeriodWindow(range.from, range.to);
  if (previous) {
    const previousWhere = { gte: previous.from, lt: previous.to };
    const configuredRetention = dataset === "engagement"
      ? analyticsDetailRetentionDays((await db.analyticsSetting.findUnique({ where: { key: "detail_retention_days" }, select: { value: true } }))?.value)
      : 0;
    const previousDetailAvailable = dataset === "engagement" && previous.from >= new Date(Date.now() - configuredRetention * 24 * 60 * 60_000);
    let currentTotal = 0;
    let previousTotal = 0;
    if (["countries", "devices", "heatmap"].includes(dataset)) {
      rows.push(["Period comparison", `Unavailable: ${dataset} history is not retained in comparable aggregate dimensions`, ...Array(Math.max(0, rows[0].length - 2)).fill("")]);
    } else if (dataset === "engagement") {
      if (!previousDetailAvailable) {
        rows.push(["Period comparison", "Unavailable: previous engagement detail is outside configured retention", ...Array(Math.max(0, rows[0].length - 2)).fill("")]);
      } else {
        const [currentEvents, previousEvents, currentLikes, previousLikes, currentComments, previousComments] = await Promise.all([
          db.analyticsEvent.groupBy({ by: ["type"], where: { occurredAt: where }, _count: { _all: true } }),
          db.analyticsEvent.groupBy({ by: ["type"], where: { occurredAt: previousWhere }, _count: { _all: true } }),
          db.poemLike.count({ where: { createdAt: where, poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: range.to } } } }),
          db.poemLike.count({ where: { createdAt: previousWhere, poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: previous.to } } } }),
          db.poemComment.count({ where: { status: "APPROVED", createdAt: where } }),
          db.poemComment.count({ where: { status: "APPROVED", createdAt: previousWhere } }),
        ]);
        const previousByType = new Map(previousEvents.map((item) => [item.type, item._count._all]));
        const compared = [...currentEvents.map((item) => ({ label: item.type, current: item._count._all, previous: previousByType.get(item.type) ?? 0 })), { label: "poem_likes", current: currentLikes, previous: previousLikes }, { label: "approved_comments", current: currentComments, previous: previousComments }];
        rows.push(["Period comparison · engagement actions", "Current / Previous equal-length period / change", "Retained-detail comparison"]);
        for (const item of compared) rows.push([item.label, `${item.current} / ${item.previous} / ${percentChange(item.current, item.previous)}`, "Recorded metric; see collection note above"]);
      }
    } else {
      const kind = dataset === "pages" ? "page" : dataset === "sources" ? "source" : "poem";
      const countCurrent = dataset === "pages"
        ? db.analyticsPageView.count({ where: { arrivedAt: where } })
        : dataset === "sources"
          ? db.analyticsSession.count({ where: { startedAt: where } })
          : db.analyticsPageView.count({ where: { arrivedAt: where, category: "poem" } });
      const countPrevious = dataset === "pages"
        ? db.analyticsPageView.count({ where: { arrivedAt: previousWhere } })
        : dataset === "sources"
          ? db.analyticsSession.count({ where: { startedAt: previousWhere } })
          : db.analyticsPageView.count({ where: { arrivedAt: previousWhere, category: "poem" } });
      const currentDays = analyticsAggregateDayRange(range.from, range.to);
      const previousDays = analyticsAggregateDayRange(previous.from, previous.to);
      const [currentDetail, previousDetail, currentArchived, previousArchived] = await Promise.all([
        countCurrent,
        countPrevious,
        db.analyticsDailyAggregate.aggregate({ where: { kind, day: currentDays }, _sum: { count: true } }),
        db.analyticsDailyAggregate.aggregate({ where: { kind, day: previousDays }, _sum: { count: true } }),
      ]);
      currentTotal = currentDetail + Number(currentArchived._sum.count ?? BigInt(0));
      previousTotal = previousDetail + Number(previousArchived._sum.count ?? BigInt(0));
      const width = Math.max(0, rows[0].length - 2);
      const label = dataset === "pages" ? "page views" : dataset === "sources" ? "sessions" : "poem views";
      rows.push([`Period comparison · ${label}`, `Current period · ${currentTotal}`, ...Array(width).fill("")]);
      rows.push([`Period comparison · ${label}`, `Previous equal-length period · ${previousTotal}`, ...Array(width).fill("")]);
      rows.push([`Period comparison · ${label}`, `Change · ${percentChange(currentTotal, previousTotal)}`, ...Array(width).fill("")]);
    }
  }
  const reportName = ({ pages: "Page activity", sources: "Traffic sources", poems: "Poem performance", countries: "Approximate countries", devices: "Devices and browsers", engagement: "Reader engagement", heatmap: "Reading activity heatmap" } as const)[dataset as "pages" | "sources" | "poems" | "countries" | "devices" | "engagement" | "heatmap"];
  const generatedAt = new Intl.DateTimeFormat("en-CA", { dateStyle: "full", timeStyle: "long", timeZone: "America/Toronto" }).format(new Date());
  if (format === "xlsx") {
    const body = await analyticsXlsx(rows, reportName, range.label, generatedAt);
    return new NextResponse(Buffer.from(body), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="words-by-simran-analytics-${dataset}.xlsx"`, "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" } });
  }
  if (format === "pdf") {
    const body = await analyticsPdf(rows, reportName, range.label, generatedAt);
    return new NextResponse(Buffer.from(body), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="words-by-simran-analytics-${dataset}.pdf"`, "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" } });
  }
  return new NextResponse(analyticsCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="words-by-simran-analytics-${dataset}.csv"`, "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" } });
}
