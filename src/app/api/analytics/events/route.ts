import { randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { currentAdmin } from "@/lib/auth";
import { classifyDevice, parseConsent, safeUtm, sanitizedPath, signAnalyticsValue, sourceFrom, validDimension, verifyAnalyticsValue } from "@/lib/analytics-security";
import { readBoundedJson } from "@/lib/bounded-json";
import { sessionCookieSecure } from "@/lib/session-cookie";
import { getContentProtection } from "@/lib/content-protection";

export const dynamic = "force-dynamic";

const CONSENT = "poems-analytics-choice";
const VISITOR = "poems-analytics-visitor";
const SESSION = "poems-analytics-session";
const heartbeatTimes = new Map<string, number>();

const eventSchema = z.object({
  kind: z.enum(["pageview", "heartbeat", "milestone", "protection", "share"]),
  pageId: z.string().uuid().optional(),
  path: z.string().max(512),
  title: z.string().max(160).optional(),
  activeSeconds: z.number().int().min(0).max(30).optional(),
  scrollPercent: z.number().int().min(0).max(100).optional(),
  milestone: z.union([z.literal(25), z.literal(50), z.literal(75), z.literal(100)]).optional(),
  screenWidth: z.number().int().min(0).max(10_000).optional(), screenHeight: z.number().int().min(0).max(10_000).optional(),
  viewportWidth: z.number().int().min(0).max(10_000).optional(), viewportHeight: z.number().int().min(0).max(10_000).optional(),
  colourScheme: z.enum(["light", "dark"]).optional(), language: z.string().max(35).optional(), timezone: z.string().max(80).optional(),
  referrer: z.string().max(2048).optional(), utmSource: z.string().max(120).optional(), utmMedium: z.string().max(120).optional(), utmCampaign: z.string().max(120).optional(),
  protectionType: z.enum(["copy", "cut", "context_menu", "drag", "print", "save"]).optional(),
}).strict();

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try { const url = new URL(origin); return url.host.toLowerCase() === host.toLowerCase() && (url.protocol === "https:" || (process.env.POEMS_TEST_MODE === "1" && url.protocol === "http:" && url.hostname === "localhost")); } catch { return false; }
}

function cookieOptions(request: Request, maxAge?: number) {
  return { httpOnly: true, secure: sessionCookieSecure(process.env.NODE_ENV, process.env.POEMS_TEST_MODE, request.headers.get("host")), sameSite: "lax" as const, path: "/", ...(maxAge ? { maxAge } : {}) };
}

function reference() { return randomBytes(6).toString("hex").toUpperCase(); }

function pageCategory(path: string) {
  if (path.startsWith("/poems/")) return "poem";
  if (path.startsWith("/collections/")) return "collection";
  if (path === "/") return "home";
  if (path === "/search") return "search";
  return "page";
}

function referrerDomain(referrer?: string) {
  if (!referrer) return null;
  try { const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, ""); return host && host.length <= 255 ? host : null; } catch { return null; }
}

function response(status = 204) { return new NextResponse(null, { status, headers: { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" } }); }

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "origin_rejected" }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  const body = await readBoundedJson(request, 4096);
  if (!body.ok && body.reason === "too_large") return response(413);
  const jar = await cookies();
  if (parseConsent(jar.get(CONSENT)?.value) !== "accepted") return response();
  if (await currentAdmin()) return response();
  const parsed = eventSchema.safeParse(body.ok ? body.value : null);
  if (!parsed.success) return NextResponse.json({ error: "invalid_event" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const path = sanitizedPath(parsed.data.path);
  if (!path || path.startsWith("/admin") || path.startsWith("/api/")) return response(400);
  if (parsed.data.kind === "pageview" && !parsed.data.pageId) return response(400);
  if (parsed.data.kind === "protection" && !parsed.data.protectionType) return response(400);
  if (parsed.data.kind === "protection" && !(await getContentProtection()).logProtectionEvents) return response();

  const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 512);
  const device = classifyDevice(userAgent);
  if (device.bot || !userAgent) return response();

  let visitorId = verifyAnalyticsValue("visitor", jar.get(VISITOR)?.value);
  if (!visitorId) {
    visitorId = randomUUID();
    jar.set(VISITOR, signAnalyticsValue("visitor", visitorId), cookieOptions(request, 60 * 60 * 24 * 365));
  }
  const screenWidth = validDimension(parsed.data.screenWidth);
  const screenHeight = validDimension(parsed.data.screenHeight);
  const viewportWidth = validDimension(parsed.data.viewportWidth);
  const viewportHeight = validDimension(parsed.data.viewportHeight);
  const utmSource = safeUtm(parsed.data.utmSource, 80);
  const utmMedium = safeUtm(parsed.data.utmMedium, 80);
  const utmCampaign = safeUtm(parsed.data.utmCampaign, 120);
  const now = new Date();

  return db.$transaction(async (tx) => {
    // Serialize event writes with withdrawal for this random visitor ID. If an event
    // wins, withdrawal deletes its records afterward; if withdrawal wins, this request
    // observes the tombstone and cannot recreate any child records.
    await tx.$queryRaw<{ lock: string }[]>(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${visitorId}, 0))::text AS lock`);
    let publicPoem: { id: string } | null = null;
    if ((parsed.data.kind === "pageview" || parsed.data.kind === "share") && path.startsWith("/poems/")) {
      const slug = path.slice("/poems/".length);
      publicPoem = slug && !slug.includes("/") ? await tx.poem.findFirst({ where: { slug, status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: now } }, select: { id: true } }) : null;
      if (!publicPoem) return response(404);
    }
    const withdrawn = await tx.analyticsVisitor.findFirst({ where: { id: visitorId, withdrawnAt: { not: null } }, select: { id: true } });
    if (withdrawn) return response();
    const visitor = await tx.analyticsVisitor.upsert({
      where: { id: visitorId },
      create: { id: visitorId, reference: reference(), consentedAt: now, firstSeenAt: now, lastSeenAt: now, timezone: parsed.data.timezone?.slice(0, 80), deviceType: device.deviceType, browser: device.browser, operatingSystem: device.operatingSystem, screenWidth, screenHeight, viewportWidth, viewportHeight, colourScheme: parsed.data.colourScheme },
      update: { lastSeenAt: now, timezone: parsed.data.timezone?.slice(0, 80), deviceType: device.deviceType, browser: device.browser, operatingSystem: device.operatingSystem, screenWidth: screenWidth ?? undefined, screenHeight: screenHeight ?? undefined, viewportWidth: viewportWidth ?? undefined, viewportHeight: viewportHeight ?? undefined, colourScheme: parsed.data.colourScheme },
      select: { id: true, withdrawnAt: true },
    });
    if (visitor.withdrawnAt) return response();

    let sessionId = verifyAnalyticsValue("session", jar.get(SESSION)?.value);
    let session = sessionId ? await tx.analyticsSession.findFirst({ where: { id: sessionId, visitorId }, select: { id: true, lastActiveAt: true } }) : null;
    if (session && now.getTime() - session.lastActiveAt.getTime() > 30 * 60_000) {
      await tx.analyticsSession.updateMany({ where: { id: session.id, endedAt: null }, data: { endedAt: session.lastActiveAt } });
      session = null;
    }

    if (parsed.data.kind === "pageview") {
      const pageId = parsed.data.pageId!;
      if (!session) {
        const source = sourceFrom(parsed.data.referrer ?? null, utmSource);
        const referrer = referrerDomain(parsed.data.referrer);
        const created = await tx.analyticsSession.create({ data: { reference: reference(), visitorId, entryPath: path, exitPath: path, referrerDomain: referrer, source, medium: utmMedium, campaign: utmCampaign }, select: { id: true } });
        sessionId = created.id;
        session = { id: created.id, lastActiveAt: now };
        jar.set(SESSION, signAnalyticsValue("session", created.id), cookieOptions(request));
      }
      const existing = await tx.analyticsPageView.findUnique({ where: { id: pageId }, select: { sessionId: true } });
      if (existing) return existing.sessionId === session.id ? response() : response(409);
      await tx.analyticsPageView.create({ data: { id: pageId, sessionId: session.id, path, title: parsed.data.title?.slice(0, 160) || "Untitled page", category: pageCategory(path), poemId: publicPoem?.id ?? null } });
      await tx.analyticsSession.update({ where: { id: session.id }, data: { pageViews: { increment: 1 }, lastActiveAt: now, exitPath: path } });
      await tx.analyticsVisitor.update({ where: { id: visitorId }, data: { lastSeenAt: now } });
      return response();
    }

    if (parsed.data.kind === "protection") {
      if (!session) return response(409);
      const page = await tx.analyticsPageView.findFirst({ where: { sessionId: session.id, path, poemId: { not: null } }, orderBy: { arrivedAt: "desc" }, select: { id: true, poemId: true } });
      if (!page?.poemId) return response(404);
      await tx.analyticsEvent.createMany({ data: [{ visitorId, sessionId: session.id, pageViewId: page.id, poemId: page.poemId, type: `blocked_${parsed.data.protectionType}`, occurredAt: now }], skipDuplicates: true });
      return response();
    }

    if (parsed.data.kind === "share") {
      if (!session) return response(409);
      if (!publicPoem) return response(404);
      const page = await tx.analyticsPageView.findFirst({ where: { sessionId: session.id, path, poemId: publicPoem.id }, orderBy: { arrivedAt: "desc" }, select: { id: true } });
      if (!page) return response(404);
      await tx.analyticsEvent.create({ data: { visitorId, sessionId: session.id, pageViewId: page.id, poemId: publicPoem.id, type: "share_link", occurredAt: now } });
      return response();
    }

    if (!parsed.data.pageId) return response(400);
    if (!session) return response(409);
    const page = await tx.analyticsPageView.findFirst({ where: { id: parsed.data.pageId, sessionId: session.id, path }, select: { id: true, poemId: true, arrivedAt: true, maxScrollPercent: true } });
    if (!page) return response(404);

    if (parsed.data.kind === "heartbeat") {
      const key = `${session.id}:${page.id}`;
      const last = heartbeatTimes.get(key) ?? 0;
      if (now.getTime() - last < 8_000) return response(429);
      heartbeatTimes.set(key, now.getTime());
      if (heartbeatTimes.size > 4000) for (const [entry, timestamp] of heartbeatTimes) if (now.getTime() - timestamp > 60_000) heartbeatTimes.delete(entry);
      const activeSeconds = Math.min(15, parsed.data.activeSeconds ?? 0);
      await tx.analyticsPageView.update({ where: { id: page.id }, data: { lastActiveAt: now, activeSeconds: { increment: activeSeconds }, elapsedSeconds: Math.max(0, Math.floor((now.getTime() - page.arrivedAt.getTime()) / 1000)), maxScrollPercent: Math.max(page.maxScrollPercent, parsed.data.scrollPercent ?? 0) } });
      await tx.analyticsSession.update({ where: { id: session.id }, data: { lastActiveAt: now, exitPath: path, activeSeconds: { increment: activeSeconds } } });
      await tx.analyticsVisitor.update({ where: { id: visitorId }, data: { lastSeenAt: now } });
      return response();
    }

    const milestone = parsed.data.milestone;
    if (!milestone) return response(400);
    const type = `scroll_${milestone}`;
    await tx.analyticsEvent.createMany({ data: [{ visitorId, sessionId: session.id, pageViewId: page.id, poemId: page.poemId, type, occurredAt: now }], skipDuplicates: true });
    await tx.analyticsPageView.update({ where: { id: page.id }, data: { maxScrollPercent: Math.max(milestone, parsed.data.scrollPercent ?? milestone), lastActiveAt: now } });
    return response();
  });
}
