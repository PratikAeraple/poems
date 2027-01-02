import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { requireSameOrigin } from "@/lib/auth";
import { currentReader, readerSessionCookieName, readerSessionCookieOptions } from "@/lib/reader-auth";
import { db } from "@/lib/db";
import { readBoundedJson } from "@/lib/bounded-json";
import { z } from "zod";
import { removeStoredReaderAvatar } from "@/lib/reader-avatar";

export const dynamic = "force-dynamic";
const responseHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

const profileSchema = z.object({ displayName: z.string().trim().min(1).max(80).refine((value) => !/[\u0000-\u001f\u007f]/u.test(value)) }).strict();

export async function PATCH(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: responseHeaders }); }
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers: responseHeaders });
  const body = await readBoundedJson(request, 1024);
  if (!body.ok) return NextResponse.json({ error: body.reason === "too_large" ? "payload_too_large" : "invalid_profile" }, { status: body.reason === "too_large" ? 413 : 400, headers: responseHeaders });
  const parsed = profileSchema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_profile" }, { status: 400, headers: responseHeaders });
  const saved = await db.reader.updateMany({ where: { id: reader.id, verifiedAt: { not: null }, disabledAt: null }, data: { displayName: parsed.data.displayName } });
  if (!saved.count) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers: responseHeaders });
  return NextResponse.json({ displayName: parsed.data.displayName }, { headers: responseHeaders });
}

export async function DELETE() {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: responseHeaders }); }
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers: responseHeaders });
  const account = await db.reader.findUnique({ where: { id: reader.id }, select: { avatarStoredName: true } });
  await db.reader.delete({ where: { id: reader.id } });
  await removeStoredReaderAvatar(account?.avatarStoredName);
  const host = (await headers()).get("host")?.toLowerCase();
  const response = NextResponse.json({ deleted: true }, { headers: responseHeaders });
  response.cookies.set(readerSessionCookieName, "", { ...readerSessionCookieOptions(new Date(0), process.env.NODE_ENV, process.env.POEMS_TEST_MODE, host), maxAge: 0 });
  return response;
}
