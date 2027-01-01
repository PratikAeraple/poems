import argon2 from "argon2";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { allowReaderAuthAttempt } from "@/lib/reader-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const schema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{40,60}$/), password: z.string().min(12).max(128) });

export async function POST(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers }); }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 1024) return NextResponse.json({ error: "request_too_large" }, { status: 413, headers });
  let candidate: unknown;
  try { candidate = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400, headers }); }
  const parsed = schema.safeParse(candidate);
  if (!parsed.success) return NextResponse.json({ error: "invalid_or_expired_link" }, { status: 400, headers });
  if (!await allowReaderAuthAttempt("reset-complete", hashToken(parsed.data.token), 8)) return NextResponse.json({ error: "request_rate_limited" }, { status: 429, headers });
  const tokenHash = hashToken(parsed.data.token);
  const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 });
  const changed = await db.$transaction(async (tx) => {
    const token = await tx.readerToken.findUnique({ where: { tokenHash }, select: { id: true, readerId: true, kind: true, expiresAt: true, usedAt: true } });
    if (!token || token.kind !== "RESET_PASSWORD" || token.usedAt || token.expiresAt <= new Date()) return false;
    const consumed = await tx.readerToken.updateMany({ where: { id: token.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (consumed.count !== 1) return false;
    const updated = await tx.reader.updateMany({ where: { id: token.readerId, verifiedAt: { not: null }, disabledAt: null }, data: { passwordHash } });
    if (updated.count !== 1) return false;
    await tx.readerSession.updateMany({ where: { readerId: token.readerId, revokedAt: null }, data: { revokedAt: new Date() } });
    return true;
  });
  return changed ? NextResponse.json({ changed: true }, { headers }) : NextResponse.json({ error: "invalid_or_expired_link" }, { status: 400, headers });
}
