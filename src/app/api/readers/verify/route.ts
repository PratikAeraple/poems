import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { allowReaderAuthAttempt, readerSessionCookieName, readerSessionCookieOptions } from "@/lib/reader-auth";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const inputSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{40,60}$/) });

export async function POST(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers }); }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 512) return NextResponse.json({ error: "request_too_large" }, { status: 413, headers });
  let candidate: unknown;
  try { candidate = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400, headers }); }
  const parsed = inputSchema.safeParse(candidate);
  if (!parsed.success) return NextResponse.json({ error: "invalid_or_expired_link" }, { status: 400, headers });
  if (!await allowReaderAuthAttempt("verify", hashToken(parsed.data.token), 8)) return NextResponse.json({ error: "request_rate_limited" }, { status: 429, headers });
  const tokenHash = hashToken(parsed.data.token);
  const sessionToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60_000);
  const reader = await db.$transaction(async (tx) => {
    const token = await tx.readerToken.findUnique({ where: { tokenHash }, select: { id: true, readerId: true, kind: true, expiresAt: true, usedAt: true } });
    if (!token || token.kind !== "VERIFY_EMAIL" || token.usedAt || token.expiresAt <= new Date()) return null;
    const consumed = await tx.readerToken.updateMany({ where: { id: token.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (consumed.count !== 1) return null;
    const updated = await tx.reader.updateMany({ where: { id: token.readerId, verifiedAt: null, disabledAt: null }, data: { verifiedAt: new Date() } });
    if (updated.count !== 1) return null;
    await tx.readerSession.create({ data: { readerId: token.readerId, tokenHash: hashToken(sessionToken), expiresAt } });
    return tx.reader.findUnique({ where: { id: token.readerId }, select: { id: true, displayName: true } });
  });
  if (!reader) return NextResponse.json({ error: "invalid_or_expired_link" }, { status: 400, headers });
  const response = NextResponse.json({ verified: true, displayName: reader.displayName }, { headers });
  const host = request.headers.get("host")?.toLowerCase();
  response.cookies.set(readerSessionCookieName, sessionToken, readerSessionCookieOptions(expiresAt, process.env.NODE_ENV, process.env.POEMS_TEST_MODE, host));
  return response;
}
