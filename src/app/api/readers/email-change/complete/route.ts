import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/auth";
import { readBoundedJson } from "@/lib/bounded-json";
import { hashToken } from "@/lib/crypto";
import { db } from "@/lib/db";
import { allowReaderAuthAttempt } from "@/lib/reader-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const schema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{40,60}$/) }).strict();

export async function POST(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers }); }
  const body = await readBoundedJson(request, 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_or_expired_link" }, { status: body.reason === "too_large" ? 413 : 400, headers });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_or_expired_link" }, { status: 400, headers });
  const tokenHash = hashToken(parsed.data.token);
  if (!await allowReaderAuthAttempt("verify", tokenHash, 8)) return NextResponse.json({ error: "request_rate_limited" }, { status: 429, headers });
  try {
    const changed = await db.$transaction(async (tx) => {
      const now = new Date();
      const token = await tx.readerToken.findUnique({ where: { tokenHash }, select: { id: true, readerId: true, kind: true, expiresAt: true, usedAt: true } });
      if (!token || token.kind !== "CHANGE_EMAIL" || token.usedAt || token.expiresAt <= now) return false;
      const reader = await tx.reader.findUnique({ where: { id: token.readerId }, select: { pendingEmail: true, verifiedAt: true, disabledAt: true } });
      if (!reader?.pendingEmail || !reader.verifiedAt || reader.disabledAt) return false;
      const consumed = await tx.readerToken.updateMany({ where: { id: token.id, kind: "CHANGE_EMAIL", usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (consumed.count !== 1) return false;
      const updated = await tx.reader.updateMany({ where: { id: token.readerId, pendingEmail: reader.pendingEmail, verifiedAt: { not: null }, disabledAt: null }, data: { email: reader.pendingEmail, pendingEmail: null } });
      if (updated.count !== 1) return false;
      await tx.readerSession.updateMany({ where: { readerId: token.readerId, revokedAt: null }, data: { revokedAt: now } });
      await tx.readerToken.updateMany({ where: { readerId: token.readerId, usedAt: null }, data: { usedAt: now } });
      return true;
    });
    return changed ? NextResponse.json({ changed: true }, { headers }) : NextResponse.json({ error: "invalid_or_expired_link" }, { status: 400, headers });
  } catch {
    // A concurrent account claiming this address or another database conflict
    // must not expose the address or leave a reusable change token behind.
    await db.$transaction(async (tx) => {
      const token = await tx.readerToken.findUnique({ where: { tokenHash }, select: { id: true, readerId: true, kind: true } });
      if (!token || token.kind !== "CHANGE_EMAIL") return;
      const reader = await tx.reader.findUnique({ where: { id: token.readerId }, select: { pendingEmail: true } });
      const invalidated = await tx.readerToken.updateMany({ where: { id: token.id, usedAt: null }, data: { usedAt: new Date() } });
      // An older concurrent token must not clear the pending address belonging
      // to a newer request after it has already been invalidated.
      if (invalidated.count === 1 && reader?.pendingEmail) await tx.reader.updateMany({ where: { id: token.readerId, pendingEmail: reader.pendingEmail }, data: { pendingEmail: null } });
    }).catch(() => undefined);
    return NextResponse.json({ error: "invalid_or_expired_link" }, { status: 400, headers });
  }
}
