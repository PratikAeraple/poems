import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { allowReaderAuthAttempt } from "@/lib/reader-auth";
import { readerEmailConfigured, sendReaderEmail } from "@/lib/reader-mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const schema = z.object({ email: z.string().trim().email().max(254) });

export async function POST(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers }); }
  if (!readerEmailConfigured()) return NextResponse.json({ submitted: true }, { status: 202, headers });
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 1024) return NextResponse.json({ error: "request_too_large" }, { status: 413, headers });
  let candidate: unknown;
  try { candidate = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400, headers }); }
  const parsed = schema.safeParse(candidate);
  if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400, headers });
  const email = parsed.data.email.toLowerCase();
  if (!await allowReaderAuthAttempt("reset", email, 3)) return NextResponse.json({ error: "request_rate_limited" }, { status: 429, headers });
  const reader = await db.reader.findUnique({ where: { email }, select: { id: true, email: true, verifiedAt: true, disabledAt: true } });
  if (reader?.verifiedAt && !reader.disabledAt) {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 30 * 60_000);
    await db.readerToken.create({ data: { readerId: reader.id, tokenHash: hashToken(token), kind: "RESET_PASSWORD", expiresAt } });
    const base = (process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com").replace(/\/+$/, "");
    try { await sendReaderEmail(reader.email, "Reset your Words by Simran reader password", `To choose a new password, open:\n\n${base}/account/reset?complete=1#token=${token}\n\nThis link expires in 30 minutes. If you did not request it, ignore this message.`); }
    catch { await db.readerToken.deleteMany({ where: { tokenHash: hashToken(token), usedAt: null } }); }
  }
  return NextResponse.json({ submitted: true }, { status: 202, headers });
}
