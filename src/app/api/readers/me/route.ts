import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { requireSameOrigin } from "@/lib/auth";
import { currentReader, readerSessionCookieName, readerSessionCookieOptions } from "@/lib/reader-auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const responseHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function DELETE() {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: responseHeaders }); }
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers: responseHeaders });
  await db.reader.delete({ where: { id: reader.id } });
  const host = (await headers()).get("host")?.toLowerCase();
  const response = NextResponse.json({ deleted: true }, { headers: responseHeaders });
  response.cookies.set(readerSessionCookieName, "", { ...readerSessionCookieOptions(new Date(0), process.env.NODE_ENV, process.env.POEMS_TEST_MODE, host), maxAge: 0 });
  return response;
}
