import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { readerEmailConfigured, sendReaderEmail } from "@/lib/reader-mail";
import { allowReaderAuthAttempt } from "@/lib/reader-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const inputSchema = z.object({ email: z.string().trim().email().max(254), displayName: z.string().trim().min(1).max(80), password: z.string().min(12).max(128) });

export async function POST(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers }); }
  if (!readerEmailConfigured()) return NextResponse.json({ error: "reader_registration_unavailable" }, { status: 503, headers });
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 2048) return NextResponse.json({ error: "request_too_large" }, { status: 413, headers });
  let candidate: unknown;
  try { candidate = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400, headers }); }
  const parsed = inputSchema.safeParse(candidate);
  if (!parsed.success) return NextResponse.json({ error: "invalid_registration" }, { status: 400, headers });
  const email = parsed.data.email.toLowerCase();
  if (!await allowReaderAuthAttempt("register", email, 3)) return NextResponse.json({ error: "request_rate_limited" }, { status: 429, headers });
  const existing = await db.reader.findUnique({ where: { email }, select: { id: true, verifiedAt: true, disabledAt: true } });
  if (existing) {
    if (!existing.verifiedAt && !existing.disabledAt) {
      const token = randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + 30 * 60_000);
      await db.$transaction(async (tx) => {
        await tx.readerToken.updateMany({ where: { readerId: existing.id, kind: "VERIFY_EMAIL", usedAt: null }, data: { usedAt: new Date() } });
        await tx.readerToken.create({ data: { readerId: existing.id, tokenHash: hashToken(token), kind: "VERIFY_EMAIL", expiresAt } });
      });
      const base = (process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com").replace(/\/+$/, "");
      try { await sendReaderEmail(email, "Verify your Words by Simran reader account", `To verify this reader account, open:\n\n${base}/account/verify#token=${token}\n\nThis link expires in 30 minutes. If you did not request this account, ignore this message.`); }
      catch { await db.readerToken.deleteMany({ where: { readerId: existing.id, tokenHash: hashToken(token), usedAt: null } }); }
    }
    return NextResponse.json({ submitted: true }, { status: 202, headers });
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 30 * 60_000);
  let readerId: string;
  try {
    const reader = await db.$transaction(async (tx) => {
      const created = await tx.reader.create({ data: { email, displayName: parsed.data.displayName, passwordHash: await argon2.hash(parsed.data.password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 }) } });
      await tx.readerToken.create({ data: { readerId: created.id, tokenHash: hashToken(token), kind: "VERIFY_EMAIL", expiresAt } });
      return created;
    });
    readerId = reader.id;
  } catch {
    // The unique constraint may have won a simultaneous signup race. Keep the
    // same response as an existing account so email addresses are not exposed.
    return NextResponse.json({ submitted: true }, { status: 202, headers });
  }
  const base = (process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com").replace(/\/+$/, "");
  try {
    await sendReaderEmail(email, "Verify your Words by Simran reader account", `To verify this reader account, open:\n\n${base}/account/verify#token=${token}\n\nThis link expires in 30 minutes. If you did not request this account, ignore this message.`);
  } catch {
    await db.reader.delete({ where: { id: readerId } }).catch(() => undefined);
    return NextResponse.json({ error: "verification_delivery_unavailable" }, { status: 503, headers });
  }
  return NextResponse.json({ submitted: true }, { status: 202, headers });
}
