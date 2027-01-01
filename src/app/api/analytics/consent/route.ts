import { randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { parseConsent, signAnalyticsValue, verifyAnalyticsValue } from "@/lib/analytics-security";
import { readBoundedJson } from "@/lib/bounded-json";
import { sessionCookieSecure } from "@/lib/session-cookie";

export const dynamic = "force-dynamic";
const consentCookie = "poems-analytics-choice";
const visitorCookie = "poems-analytics-visitor";
const sessionCookie = "poems-analytics-session";

function visitorReference() { return randomBytes(6).toString("hex").toUpperCase(); }

async function withdrawAnalytics(visitorId: string) {
  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.$queryRaw<{ lock: string }[]>(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${visitorId}, 0))::text AS lock`);
    // A short redacted tombstone rejects event requests already in flight, including
    // the first pageview racing with a very quick consent withdrawal.
    const redacted = {
      withdrawnAt: now,
      consentedAt: now,
      firstSeenAt: now,
      lastSeenAt: now,
      countryCode: null,
      timezone: null,
      deviceType: null,
      browser: null,
      operatingSystem: null,
      screenWidth: null,
      screenHeight: null,
      viewportWidth: null,
      viewportHeight: null,
      colourScheme: null,
      // Consent withdrawal removes an explicit account association as well as the session details.
      readerId: null,
    };
    await tx.analyticsVisitor.upsert({ where: { id: visitorId }, create: { id: visitorId, reference: visitorReference(), ...redacted }, update: redacted });
    await tx.analyticsSession.deleteMany({ where: { visitorId } });
  });
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try { const url = new URL(origin); return url.host.toLowerCase() === host.toLowerCase() && (url.protocol === "https:" || (process.env.POEMS_TEST_MODE === "1" && url.protocol === "http:" && url.hostname === "localhost")); } catch { return false; }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "origin_rejected" }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  const body = await readBoundedJson(request, 512);
  if (!body.ok && body.reason === "too_large") return NextResponse.json({ error: "payload_too_large" }, { status: 413, headers: { "Cache-Control": "private, no-store" } });
  const parsed = z.object({ choice: z.enum(["accepted", "declined"]) }).safeParse(body.ok ? body.value : null);
  if (!parsed.success) return NextResponse.json({ error: "invalid_preference" }, { status: 400 });
  const jar = await cookies();
  if (parsed.data.choice === "declined") {
    const visitorId = verifyAnalyticsValue("visitor", jar.get(visitorCookie)?.value);
    if (visitorId) await withdrawAnalytics(visitorId);
    jar.delete(visitorCookie);
    jar.delete(sessionCookie);
  } else {
    const priorConsent = parseConsent(jar.get(consentCookie)?.value);
    const existingVisitor = verifyAnalyticsValue("visitor", jar.get(visitorCookie)?.value);
    const activeVisitor = existingVisitor ? await db.analyticsVisitor.findFirst({ where: { id: existingVisitor, withdrawnAt: null }, select: { id: true } }) : null;
    if (priorConsent !== "accepted" || !activeVisitor) jar.set(visitorCookie, signAnalyticsValue("visitor", randomUUID()), { httpOnly: true, secure: sessionCookieSecure(process.env.NODE_ENV, process.env.POEMS_TEST_MODE, request.headers.get("host")), sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  }
  const timestampedChoice = `${parsed.data.choice}:${Date.now()}`;
  jar.set(consentCookie, signAnalyticsValue("consent", timestampedChoice), { httpOnly: true, secure: sessionCookieSecure(process.env.NODE_ENV, process.env.POEMS_TEST_MODE, request.headers.get("host")), sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "origin_rejected" }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  const jar = await cookies();
  const visitorId = verifyAnalyticsValue("visitor", jar.get(visitorCookie)?.value);
  if (visitorId) await withdrawAnalytics(visitorId);
  jar.delete(visitorCookie);
  jar.delete(sessionCookie);
  jar.set(consentCookie, signAnalyticsValue("consent", `declined:${Date.now()}`), { httpOnly: true, secure: sessionCookieSecure(process.env.NODE_ENV, process.env.POEMS_TEST_MODE, request.headers.get("host")), sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}
