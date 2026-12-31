import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { analyticsWindow } from "@/lib/analytics-report";
import { analyticsCsv } from "@/lib/analytics-csv";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const url = new URL(request.url);
  const dataset = url.searchParams.get("dataset") ?? "pages";
  if (!["pages", "sources", "poems", "countries"].includes(dataset)) return NextResponse.json({ error: "unsupported_report" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const range = analyticsWindow(url.searchParams.get("range") ?? undefined, new Date(), url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ?? undefined);
  const where = { gte: range.from ?? new Date(0), lt: range.to };
  let rows: Array<Array<string | number>>;
  if (dataset === "pages") {
    const result = await db.analyticsPageView.groupBy({ by: ["path", "title", "category"], where: { arrivedAt: where }, _count: { _all: true }, _sum: { activeSeconds: true }, _avg: { maxScrollPercent: true }, orderBy: { _count: { path: "desc" } }, take: 5000 });
    rows = [["Page title", "Path", "Category", "Views", "Active seconds", "Average maximum scroll percent"], ...result.map((item) => [item.title, item.path, item.category, item._count._all, item._sum.activeSeconds ?? 0, Math.round(item._avg.maxScrollPercent ?? 0)])];
  } else if (dataset === "sources") {
    const result = await db.analyticsSession.groupBy({ by: ["source", "medium", "campaign"], where: { startedAt: where }, _count: { _all: true }, orderBy: { _count: { source: "desc" } }, take: 5000 });
    rows = [["Source", "Medium", "Campaign", "Sessions"], ...result.map((item) => [item.source, item.medium ?? "", item.campaign ?? "", item._count._all])];
  } else if (dataset === "countries") {
    const result = await db.analyticsVisitor.groupBy({ by: ["countryCode"], where: { withdrawnAt: null, lastSeenAt: where, countryCode: { not: null } }, _count: { _all: true }, orderBy: { _count: { countryCode: "desc" } }, take: 5000 });
    rows = [["Approximate country code", "Visitor records"], ...result.map((item) => [item.countryCode ?? "Unknown", item._count._all])];
  } else {
    const result = await db.analyticsPageView.groupBy({ by: ["poemId"], where: { category: "poem", poemId: { not: null }, arrivedAt: where }, _count: { _all: true }, _sum: { activeSeconds: true }, _avg: { maxScrollPercent: true }, orderBy: { _count: { poemId: "desc" } }, take: 5000 });
    const ids = result.map((item) => item.poemId).filter((id): id is string => Boolean(id));
    const poems = ids.length ? await db.poem.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } }) : [];
    const titles = new Map(poems.map((poem) => [poem.id, poem.title]));
    rows = [["Poem title", "Views", "Active seconds", "Average maximum scroll percent"], ...result.map((item) => [titles.get(item.poemId ?? "") ?? "Removed poem", item._count._all, item._sum.activeSeconds ?? 0, Math.round(item._avg.maxScrollPercent ?? 0)])];
  }
  return new NextResponse(analyticsCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="poems-analytics-${dataset}.csv"`, "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" } });
}
