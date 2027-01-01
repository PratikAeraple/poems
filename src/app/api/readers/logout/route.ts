import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { readerSessionCookieName, readerSessionCookieOptions } from "@/lib/reader-auth";

export const dynamic = "force-dynamic";
export async function POST() {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: { "Cache-Control": "private, no-store" } }); }
  const jar = await cookies();
  const token = jar.get(readerSessionCookieName)?.value;
  if (token && /^[A-Za-z0-9_-]{40,60}$/.test(token)) await db.readerSession.updateMany({ where: { tokenHash: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
  const host = (await headers()).get("host")?.toLowerCase();
  const response = NextResponse.json({ signedOut: true }, { headers: { "Cache-Control": "private, no-store" } });
  response.cookies.set(readerSessionCookieName, "", { ...readerSessionCookieOptions(new Date(0), process.env.NODE_ENV, process.env.POEMS_TEST_MODE, host), maxAge: 0 });
  return response;
}
