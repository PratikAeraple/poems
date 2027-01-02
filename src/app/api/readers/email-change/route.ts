import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/auth";
import { readBoundedJson } from "@/lib/bounded-json";
import { hashToken } from "@/lib/crypto";
import { db } from "@/lib/db";
import { allowReaderAuthAttempt, currentReader } from "@/lib/reader-auth";
import { readerEmailConfigured, sendReaderEmail } from "@/lib/reader-mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const schema = z.object({ email: z.string().trim().email().max(254) }).strict();

export async function POST(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers }); }
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers });
  const body = await readBoundedJson(request, 1024);
  if (!body.ok) return NextResponse.json({ error: body.reason === "too_large" ? "payload_too_large" : "invalid_email" }, { status: body.reason === "too_large" ? 413 : 400, headers });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_email" }, { status: 400, headers });
  const email = parsed.data.email.toLowerCase();
  if (!await allowReaderAuthAttempt("change-email", reader.id, 5)) return NextResponse.json({ error: "request_rate_limited" }, { status: 429, headers });
  if (!readerEmailConfigured()) return NextResponse.json({ error: "email_delivery_unavailable" }, { status: 503, headers });
  if (email !== reader.email) {
    const occupied = await db.reader.findUnique({ where: { email }, select: { id: true } });
    if (!occupied) {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = hashToken(token);
      const expiresAt = new Date(Date.now() + 30 * 60_000);
      await db.$transaction(async (tx) => {
        await tx.readerToken.updateMany({ where: { readerId: reader.id, kind: "CHANGE_EMAIL", usedAt: null }, data: { usedAt: new Date() } });
        await tx.reader.update({ where: { id: reader.id }, data: { pendingEmail: email } });
        await tx.readerToken.create({ data: { readerId: reader.id, tokenHash, kind: "CHANGE_EMAIL", expiresAt } });
      });
      const base = (process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com").replace(/\/+$/, "");
      try {
        await sendReaderEmail(email, "Confirm your Words by Simran email change", `To confirm the email change for your reader account, open:\n\n${base}/account/email-change#token=${token}\n\nThis link expires in 30 minutes. If you did not request this change, ignore this message.`);
      } catch {
        await db.$transaction(async (tx) => {
          await tx.readerToken.updateMany({ where: { readerId: reader.id, tokenHash, kind: "CHANGE_EMAIL", usedAt: null }, data: { usedAt: new Date() } });
          await tx.reader.updateMany({ where: { id: reader.id, pendingEmail: email }, data: { pendingEmail: null } });
        }).catch(() => undefined);
        return NextResponse.json({ error: "email_delivery_unavailable" }, { status: 503, headers });
      }
    }
  }
  return NextResponse.json({ submitted: true }, { headers });
}
