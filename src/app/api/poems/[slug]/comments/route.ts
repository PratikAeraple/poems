import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { sessionCookieSecure } from "@/lib/session-cookie";
import { notifyActiveAdministrators } from "@/lib/admin-notifications";

export const dynamic = "force-dynamic";
const cookieName = "poems-comment-browser";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const commentInput = z.object({ name: z.string().trim().min(1).max(80), body: z.string().trim().min(5).max(2000), parentId: z.string().min(1).max(32).optional(), website: z.string().max(160).optional() });

function originIsAllowed(origin: string | null, host: string | null) {
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
    const localHttpAllowed = parsed.protocol === "http:" && loopback && parsed.host.toLowerCase() === host.toLowerCase() && (process.env.NODE_ENV !== "production" || process.env.POEMS_TEST_MODE === "1");
    return parsed.host.toLowerCase() === host.toLowerCase() && (parsed.protocol === "https:" || localHttpAllowed);
  } catch { return false; }
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const requestHeaders = await headers();
  if (!originIsAllowed(requestHeaders.get("origin"), requestHeaders.get("host"))) return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: privateHeaders });
  const { slug } = await params;
  const poem = await db.poem.findFirst({ where: { slug, status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } }, select: { id: true } });
  if (!poem) return NextResponse.json({ error: "poem_not_found" }, { status: 404, headers: privateHeaders });
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 4096) return NextResponse.json({ error: "request_too_large" }, { status: 413, headers: privateHeaders });
  let candidate: unknown;
  try { candidate = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400, headers: privateHeaders }); }
  const parsed = commentInput.safeParse(candidate);
  if (!parsed.success) return NextResponse.json({ error: "invalid_comment" }, { status: 400, headers: privateHeaders });
  if (parsed.data.website) return NextResponse.json({ submitted: true }, { status: 202, headers: privateHeaders });
  if (parsed.data.parentId) {
    const parent = await db.poemComment.findFirst({ where: { id: parsed.data.parentId, poemId: poem.id, status: "APPROVED", parentId: null }, select: { id: true } });
    if (!parent) return NextResponse.json({ error: "reply_target_unavailable" }, { status: 404, headers: privateHeaders });
  }
  const jar = await cookies();
  let token = jar.get(cookieName)?.value;
  const fresh = !token || !/^[A-Za-z0-9_-]{40,60}$/.test(token);
  if (fresh) token = randomBytes(32).toString("base64url");
  const submitterHash = hashToken(token!);
  const recent = await db.poemComment.findFirst({ where: { submitterHash, createdAt: { gt: new Date(Date.now() - 60_000) } }, select: { id: true } });
  if (recent) return NextResponse.json({ error: "comment_rate_limited" }, { status: 429, headers: privateHeaders });
  await db.$transaction(async (tx) => {
    const comment = await tx.poemComment.create({ data: { poemId: poem.id, parentId: parsed.data.parentId ?? null, displayName: parsed.data.name, body: parsed.data.body, submitterHash, status: "PENDING" }, select: { id: true } });
    await notifyActiveAdministrators(tx, { kind: "pending_comment", resourceId: comment.id, title: "A poem comment is waiting for review.", href: "/admin/comments?status=PENDING" });
  });
  const response = NextResponse.json({ submitted: true, pendingReview: true }, { status: 201, headers: privateHeaders });
  if (fresh) response.cookies.set(cookieName, token!, { httpOnly: true, secure: sessionCookieSecure(process.env.NODE_ENV, process.env.POEMS_TEST_MODE, requestHeaders.get("host")?.toLowerCase()), sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return response;
}
