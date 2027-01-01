import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/auth";
import { readBoundedJson } from "@/lib/bounded-json";
import { parseConsent, verifyAnalyticsValue } from "@/lib/analytics-security";
import { currentReader } from "@/lib/reader-auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const visitorCookie = "poems-analytics-visitor";
const consentCookie = "poems-analytics-choice";

async function currentEligibleVisitor(createOnExplicitLink = false) {
  const jar = await cookies();
  if (parseConsent(jar.get(consentCookie)?.value) !== "accepted") return null;
  const id = verifyAnalyticsValue("visitor", jar.get(visitorCookie)?.value);
  if (!id) return null;
  let visitor = await db.analyticsVisitor.findUnique({ where: { id }, select: { id: true, readerId: true, withdrawnAt: true } });
  if (visitor?.withdrawnAt) return null;
  if (!visitor && createOnExplicitLink) {
    try { await db.analyticsVisitor.create({ data: { id, reference: randomBytes(6).toString("hex").toUpperCase() } }); }
    catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      // A simultaneous consented page event may have created this identifier first.
    }
    visitor = await db.analyticsVisitor.findUnique({ where: { id }, select: { id: true, readerId: true, withdrawnAt: true } });
    if (visitor?.withdrawnAt) return null;
  }
  return visitor ?? { id, readerId: null, withdrawnAt: null };
}

export async function GET() {
  // Read-only status is protected by the HttpOnly reader session and CORS remains disabled.
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers });
  const visitor = await currentEligibleVisitor();
  return NextResponse.json({ eligible: Boolean(visitor), linked: visitor?.readerId === reader.id }, { headers });
}

export async function PATCH(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers }); }
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers });
  const body = await readBoundedJson(request, 512);
  if (!body.ok) return NextResponse.json({ error: body.reason === "too_large" ? "payload_too_large" : "invalid_choice" }, { status: body.reason === "too_large" ? 413 : 400, headers });
  const parsed = z.object({ linked: z.boolean() }).strict().safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_choice" }, { status: 400, headers });
  const visitor = await currentEligibleVisitor(parsed.data.linked);
  if (!visitor) return NextResponse.json({ error: "analytics_consent_required" }, { status: 409, headers });
  const saved = parsed.data.linked
    ? await db.analyticsVisitor.updateMany({ where: { id: visitor.id, withdrawnAt: null, OR: [{ readerId: null }, { readerId: reader.id }] }, data: { readerId: reader.id } })
    : await db.analyticsVisitor.updateMany({ where: { id: visitor.id, withdrawnAt: null, readerId: reader.id }, data: { readerId: null } });
  if (!saved.count) return NextResponse.json({ error: "analytics_link_conflict" }, { status: 409, headers });
  return NextResponse.json({ linked: parsed.data.linked }, { headers });
}
