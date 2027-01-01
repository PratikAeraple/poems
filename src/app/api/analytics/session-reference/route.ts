import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseConsent, verifyAnalyticsValue } from "@/lib/analytics-security";
import { effectivePoemProtection, getContentProtection } from "@/lib/content-protection";
import { sanitizedPath } from "@/lib/analytics-security";

export const dynamic = "force-dynamic";

const privateHeaders = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  const empty = () => NextResponse.json({ reference: null }, { headers: privateHeaders });
  const pending = () => NextResponse.json({ reference: null }, { status: 202, headers: privateHeaders });
  if (await currentAdmin()) return empty();
  const path = sanitizedPath(new URL(request.url).searchParams.get("path"));
  const slug = path?.startsWith("/poems/") ? path.slice("/poems/".length) : "";
  if (!slug || slug.includes("/")) return empty();
  const settings = await getContentProtection();
  const poem = await db.poem.findFirst({ where: { slug, status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } }, select: { protectionOverride: true } });
  if (!poem) return empty();
  const effective = effectivePoemProtection(settings, poem.protectionOverride);
  if (!effective.enabled || !effective.watermarkEnabled || !effective.sessionWatermarkEnabled) return empty();

  const jar = await cookies();
  if (parseConsent(jar.get("poems-analytics-choice")?.value) !== "accepted") return empty();
  const visitorId = verifyAnalyticsValue("visitor", jar.get("poems-analytics-visitor")?.value);
  const sessionId = verifyAnalyticsValue("session", jar.get("poems-analytics-session")?.value);
  if (!visitorId) return empty();
  if (!sessionId) return pending();

  const now = new Date();
  const session = await db.analyticsSession.findFirst({
    where: {
      id: sessionId,
      visitorId,
      endedAt: null,
      lastActiveAt: { gte: new Date(now.getTime() - 30 * 60_000) },
      visitor: { withdrawnAt: null },
    },
    select: { reference: true },
  });
  return session
    ? NextResponse.json({ reference: session.reference }, { headers: privateHeaders })
    : pending();
}
