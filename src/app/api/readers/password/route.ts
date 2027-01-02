import argon2 from "argon2";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/auth";
import { readBoundedJson } from "@/lib/bounded-json";
import { db } from "@/lib/db";
import { allowReaderAuthAttempt, currentReader, readerSessionCookieName, readerSessionCookieOptions } from "@/lib/reader-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const responseHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const schema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(12).max(128) }).strict();

export async function POST(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: responseHeaders }); }
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers: responseHeaders });
  const body = await readBoundedJson(request, 1024);
  if (!body.ok) return NextResponse.json({ error: body.reason === "too_large" ? "payload_too_large" : "invalid_password_change" }, { status: body.reason === "too_large" ? 413 : 400, headers: responseHeaders });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success || parsed.data.newPassword === parsed.data.currentPassword) return NextResponse.json({ error: "invalid_password_change" }, { status: 400, headers: responseHeaders });
  if (!await allowReaderAuthAttempt("change-password", reader.id, 5)) return NextResponse.json({ error: "request_rate_limited" }, { status: 429, headers: responseHeaders });
  const credential = await db.reader.findUnique({ where: { id: reader.id }, select: { passwordHash: true, verifiedAt: true, disabledAt: true } });
  if (!credential?.verifiedAt || credential.disabledAt) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers: responseHeaders });
  if (!credential.passwordHash) return NextResponse.json({ error: "password_change_unavailable" }, { status: 409, headers: responseHeaders });
  let currentPasswordValid = false;
  try { currentPasswordValid = await argon2.verify(credential.passwordHash, parsed.data.currentPassword); } catch { currentPasswordValid = false; }
  if (!currentPasswordValid) return NextResponse.json({ error: "current_password_incorrect" }, { status: 400, headers: responseHeaders });

  const passwordHash = await argon2.hash(parsed.data.newPassword, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 });
  const changed = await db.$transaction(async (tx) => {
    const updated = await tx.reader.updateMany({ where: { id: reader.id, passwordHash: credential.passwordHash, verifiedAt: { not: null }, disabledAt: null }, data: { passwordHash } });
    if (updated.count !== 1) return false;
    await tx.readerSession.updateMany({ where: { readerId: reader.id, revokedAt: null }, data: { revokedAt: new Date() } });
    return true;
  });
  if (!changed) return NextResponse.json({ error: "password_changed_elsewhere" }, { status: 409, headers: responseHeaders });

  const host = (await headers()).get("host")?.toLowerCase();
  const response = NextResponse.json({ changed: true }, { headers: responseHeaders });
  response.cookies.set(readerSessionCookieName, "", { ...readerSessionCookieOptions(new Date(0), process.env.NODE_ENV, process.env.POEMS_TEST_MODE, host), maxAge: 0 });
  return response;
}
