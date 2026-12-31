import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const cutoff = new Date(Date.now() - 5 * 60_000);
  const sessions = await db.analyticsSession.findMany({ where: { endedAt: null, lastActiveAt: { gte: cutoff }, visitor: { withdrawnAt: null } }, orderBy: { lastActiveAt: "desc" }, take: 50, include: { visitor: { select: { reference: true, countryCode: true, deviceType: true, browser: true, operatingSystem: true } }, pages: { orderBy: { arrivedAt: "desc" }, take: 1, select: { title: true, path: true, activeSeconds: true, maxScrollPercent: true } } } });
  const now = Date.now();
  return NextResponse.json({ generatedAt: new Date(now).toISOString(), online60Seconds: sessions.filter((session) => now - session.lastActiveAt.getTime() <= 60_000).length, online5Minutes: sessions.length, visitors: sessions.map((session) => ({ sessionId: session.id, sessionReference: session.reference, visitorReference: session.visitor.reference, lastActiveAt: session.lastActiveAt.toISOString(), startedAt: session.startedAt.toISOString(), countryCode: session.visitor.countryCode, deviceType: session.visitor.deviceType, browser: session.visitor.browser, operatingSystem: session.visitor.operatingSystem, page: session.pages[0] ? { title: session.pages[0].title, path: session.pages[0].path, activeSeconds: session.pages[0].activeSeconds, maxScrollPercent: session.pages[0].maxScrollPercent } : null })) }, { headers: { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" } });
}
