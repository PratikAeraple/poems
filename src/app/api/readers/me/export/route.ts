import { NextResponse } from "next/server";
import { currentReader } from "@/lib/reader-auth";
import { db } from "@/lib/db";
import { publicPoemWhere } from "@/lib/poems";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
const MAX_FAVOURITES = 1000;
const MAX_VISITORS = 100;
const MAX_SESSIONS = 2000;
const MAX_PAGES = 10_000;
const MAX_EVENTS = 10_000;
const MAX_BYTES = 8 * 1024 * 1024;

export async function GET() {
  const session = await currentReader();
  if (!session) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers });

  const reader = await db.reader.findUnique({
    where: { id: session.id },
    select: { email: true, displayName: true, createdAt: true, verifiedAt: true, avatarStoredName: true },
  });
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers });

  const [favourites, visitors] = await Promise.all([
    db.readerFavourite.findMany({ where: { readerId: session.id, poem: publicPoemWhere }, orderBy: { createdAt: "asc" }, take: MAX_FAVOURITES + 1, select: { createdAt: true, poem: { select: { title: true, slug: true } } } }),
    db.analyticsVisitor.findMany({ where: { readerId: session.id, withdrawnAt: null }, orderBy: { firstSeenAt: "asc" }, take: MAX_VISITORS + 1, select: { id: true, reference: true, consentedAt: true, firstSeenAt: true, lastSeenAt: true, countryCode: true, timezone: true, deviceType: true, browser: true, operatingSystem: true, screenWidth: true, screenHeight: true, viewportWidth: true, viewportHeight: true, colourScheme: true } }),
  ]);
  if (favourites.length > MAX_FAVOURITES || visitors.length > MAX_VISITORS) return tooLarge();

  const visitorIds = visitors.map((visitor) => visitor.id);
  const sessions = visitorIds.length ? await db.analyticsSession.findMany({ where: { visitorId: { in: visitorIds } }, orderBy: { startedAt: "asc" }, take: MAX_SESSIONS + 1, select: { id: true, reference: true, visitorId: true, startedAt: true, lastActiveAt: true, endedAt: true, entryPath: true, exitPath: true, referrerDomain: true, source: true, medium: true, campaign: true, activeSeconds: true, pageViews: true } }) : [];
  if (sessions.length > MAX_SESSIONS) return tooLarge();
  const sessionIds = sessions.map((item) => item.id);
  const [pages, events] = sessionIds.length ? await Promise.all([
    db.analyticsPageView.findMany({ where: { sessionId: { in: sessionIds } }, orderBy: { arrivedAt: "asc" }, take: MAX_PAGES + 1, select: { sessionId: true, path: true, title: true, category: true, arrivedAt: true, lastActiveAt: true, activeSeconds: true, elapsedSeconds: true, maxScrollPercent: true } }),
    db.analyticsEvent.findMany({ where: { sessionId: { in: sessionIds } }, orderBy: { occurredAt: "asc" }, take: MAX_EVENTS + 1, select: { sessionId: true, poemId: true, type: true, occurredAt: true, pageView: { select: { path: true } } } }),
  ]) : [[], []];
  if (pages.length > MAX_PAGES || events.length > MAX_EVENTS) return tooLarge();

  const visitorReferences = new Map(visitors.map((item) => [item.id, item.reference]));
  const sessionReferences = new Map(sessions.map((item) => [item.id, item.reference]));
  const poemIds = [...new Set(events.map((item) => item.poemId).filter((value): value is string => Boolean(value)))];
  const poems = poemIds.length ? await db.poem.findMany({ where: { id: { in: poemIds }, ...publicPoemWhere }, select: { id: true, title: true, slug: true } }) : [];
  const poemsById = new Map(poems.map((item) => [item.id, { title: item.title, slug: item.slug }]));
  const document = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    account: { email: reader.email, displayName: reader.displayName, createdAt: reader.createdAt, verifiedAt: reader.verifiedAt, hasProfilePhoto: Boolean(reader.avatarStoredName) },
    savedPublicPoems: favourites.map((item) => ({ title: item.poem.title, slug: item.poem.slug, savedAt: item.createdAt })),
    linkedAnalytics: {
      note: "Only browsers you explicitly linked to this reader profile are included. This export contains no IP address; location and network collection are disabled.",
      visitors: visitors.map((item) => ({ reference: item.reference, consentedAt: item.consentedAt, firstSeenAt: item.firstSeenAt, lastSeenAt: item.lastSeenAt, countryCode: item.countryCode, timezone: item.timezone, deviceType: item.deviceType, browser: item.browser, operatingSystem: item.operatingSystem, screenWidth: item.screenWidth, screenHeight: item.screenHeight, viewportWidth: item.viewportWidth, viewportHeight: item.viewportHeight, colourScheme: item.colourScheme })),
      sessions: sessions.map((item) => ({ reference: item.reference, visitorReference: visitorReferences.get(item.visitorId) ?? null, startedAt: item.startedAt, lastActiveAt: item.lastActiveAt, endedAt: item.endedAt, entryPath: item.entryPath, exitPath: item.exitPath, referrerDomain: item.referrerDomain, source: item.source, medium: item.medium, campaign: item.campaign, activeSeconds: item.activeSeconds, pageViews: item.pageViews })),
      pages: pages.map((item) => ({ sessionReference: sessionReferences.get(item.sessionId) ?? null, path: item.path, title: item.title, category: item.category, arrivedAt: item.arrivedAt, lastActiveAt: item.lastActiveAt, activeSeconds: item.activeSeconds, elapsedSeconds: item.elapsedSeconds, maxScrollPercent: item.maxScrollPercent })),
      events: events.map((item) => ({ sessionReference: sessionReferences.get(item.sessionId) ?? null, type: item.type, occurredAt: item.occurredAt, poem: poemsById.get(item.poemId ?? "") ?? null, path: item.pageView?.path ?? null })),
    },
  };
  const body = JSON.stringify(document, null, 2);
  if (Buffer.byteLength(body, "utf8") > MAX_BYTES) return tooLarge();
  return new NextResponse(body, { headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="words-by-simran-reader-data.json"' } });
}

function tooLarge() {
  return NextResponse.json({ error: "reader_export_exceeds_safe_limit", message: "This account has more retained activity than a single export can safely include. Contact the site owner to request an assisted export." }, { status: 413, headers });
}
