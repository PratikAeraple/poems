import argon2 from "argon2";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { allowReaderAuthAttempt, readerSessionCookieName, readerSessionCookieOptions } from "@/lib/reader-auth";
import { randomBytes } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const inputSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) });

export async function POST(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers }); }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 1024) return NextResponse.json({ error: "request_too_large" }, { status: 413, headers });
  let candidate: unknown;
  try { candidate = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400, headers }); }
  const parsed = inputSchema.safeParse(candidate);
  if (!parsed.success) return NextResponse.json({ error: "invalid_credentials" }, { status: 400, headers });
  const email = parsed.data.email.toLowerCase();
  if (!await allowReaderAuthAttempt("login", email, 8)) return NextResponse.json({ error: "request_rate_limited" }, { status: 429, headers });
  const reader = await db.reader.findUnique({ where: { email } });
  let valid = false;
  if (reader?.passwordHash) {
    try { valid = await argon2.verify(reader.passwordHash, parsed.data.password); } catch { valid = false; }
  }
  if (!reader || !valid || !reader.verifiedAt || reader.disabledAt) return NextResponse.json({ error: "invalid_credentials" }, { status: 401, headers });
  const rawToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60_000);
  const signedIn = await db.$transaction(async (tx) => {
    const current = await tx.$queryRaw<Array<{ id: string; email: string; displayName: string; passwordHash: string | null; verifiedAt: Date | null; disabledAt: Date | null }>>`SELECT "id", "email", "displayName", "passwordHash", "verifiedAt", "disabledAt" FROM "Reader" WHERE "id" = ${reader.id} FOR UPDATE`;
    const locked = current[0];
    if (!locked || locked.email !== email || locked.passwordHash !== reader.passwordHash || !locked.verifiedAt || locked.disabledAt) return null;
    await tx.readerSession.create({ data: { readerId: reader.id, tokenHash: hashToken(rawToken), expiresAt } });
    return { displayName: locked.displayName };
  });
  if (!signedIn) return NextResponse.json({ error: "invalid_credentials" }, { status: 401, headers });
  const response = NextResponse.json({ signedIn: true, displayName: signedIn.displayName }, { headers });
  response.cookies.set(readerSessionCookieName, rawToken, readerSessionCookieOptions(expiresAt, process.env.NODE_ENV, process.env.POEMS_TEST_MODE, request.headers.get("host")?.toLowerCase()));
  return response;
}
