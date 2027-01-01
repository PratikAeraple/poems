import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { sessionCookieSecure } from "@/lib/session-cookie";

export const dynamic = "force-dynamic";
const cookieName = "poems-like-browser";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function originIsAllowed(origin: string | null, host: string | null) {
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
    const localHttpAllowed = parsed.protocol === "http:" && loopback && parsed.host.toLowerCase() === host.toLowerCase() && (process.env.NODE_ENV !== "production" || process.env.POEMS_TEST_MODE === "1");
    return parsed.host.toLowerCase() === host.toLowerCase() && (parsed.protocol === "https:" || localHttpAllowed);
  } catch {
    return false;
  }
}

async function publicPoem(slug: string) {
  return db.poem.findFirst({ where: { slug, status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } }, select: { id: true } });
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const poem = await publicPoem(slug);
  if (!poem) return NextResponse.json({ error: "poem_not_found" }, { status: 404, headers: privateHeaders });
  const token = (await cookies()).get(cookieName)?.value;
  const voterHash = token && /^[A-Za-z0-9_-]{40,60}$/.test(token) ? hashToken(token) : null;
  const [count, liked] = await Promise.all([
    db.poemLike.count({ where: { poemId: poem.id } }),
    voterHash ? db.poemLike.findUnique({ where: { poemId_voterHash: { poemId: poem.id, voterHash } }, select: { id: true } }) : null,
  ]);
  return NextResponse.json({ count, liked: Boolean(liked) }, { headers: privateHeaders });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const requestHeaders = await headers();
  if (!originIsAllowed(requestHeaders.get("origin"), requestHeaders.get("host"))) return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: privateHeaders });
  const { slug } = await params;
  const poem = await publicPoem(slug);
  if (!poem) return NextResponse.json({ error: "poem_not_found" }, { status: 404, headers: privateHeaders });
  const rawBody = await request.text();
  if (rawBody.length > 512) return NextResponse.json({ error: "request_too_large" }, { status: 413, headers: privateHeaders });
  let liked: unknown;
  try { liked = (JSON.parse(rawBody) as { liked?: unknown }).liked; } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400, headers: privateHeaders }); }
  if (typeof liked !== "boolean") return NextResponse.json({ error: "invalid_request" }, { status: 400, headers: privateHeaders });

  const jar = await cookies();
  let token = jar.get(cookieName)?.value;
  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) token = liked ? randomBytes(32).toString("base64url") : undefined;
  if (token) {
    const voterHash = hashToken(token);
    if (liked) await db.poemLike.upsert({ where: { poemId_voterHash: { poemId: poem.id, voterHash } }, create: { poemId: poem.id, voterHash }, update: {} });
    else await db.poemLike.deleteMany({ where: { poemId: poem.id, voterHash } });
  }
  const count = await db.poemLike.count({ where: { poemId: poem.id } });
  const response = NextResponse.json({ count, liked }, { headers: privateHeaders });
  if (liked && token) response.cookies.set(cookieName, token, { httpOnly: true, secure: sessionCookieSecure(process.env.NODE_ENV, process.env.POEMS_TEST_MODE, requestHeaders.get("host")?.toLowerCase()), sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 365 });
  else if (!liked && token) {
    const stillUsed = await db.poemLike.findFirst({ where: { voterHash: hashToken(token) }, select: { id: true } });
    if (!stillUsed) response.cookies.set(cookieName, "", { httpOnly: true, secure: sessionCookieSecure(process.env.NODE_ENV, process.env.POEMS_TEST_MODE, requestHeaders.get("host")?.toLowerCase()), sameSite: "strict", path: "/", maxAge: 0 });
  }
  return response;
}
