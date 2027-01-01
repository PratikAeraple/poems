import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { sessionCookieSecure } from "@/lib/session-cookie";
import { notifyActiveAdministrators } from "@/lib/admin-notifications";

export const dynamic = "force-dynamic";
const cookieName = "poems-guestbook-browser";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const entryInput = z.object({ name: z.string().trim().min(1).max(80), favouritePoem: z.string().trim().max(180).optional(), body: z.string().trim().min(5).max(2000), visibility: z.enum(["PUBLIC", "PRIVATE"]), website: z.string().max(160).optional() });

function originIsAllowed(origin: string | null, host: string | null) {
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
    const localHttpAllowed = parsed.protocol === "http:" && loopback && parsed.host.toLowerCase() === host.toLowerCase() && (process.env.NODE_ENV !== "production" || process.env.POEMS_TEST_MODE === "1");
    return parsed.host.toLowerCase() === host.toLowerCase() && (parsed.protocol === "https:" || localHttpAllowed);
  } catch { return false; }
}

export async function POST(request: Request) {
  const requestHeaders = await headers();
  if (!originIsAllowed(requestHeaders.get("origin"), requestHeaders.get("host"))) return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: privateHeaders });
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 4096) return NextResponse.json({ error: "request_too_large" }, { status: 413, headers: privateHeaders });
  let candidate: unknown;
  try { candidate = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400, headers: privateHeaders }); }
  const parsed = entryInput.safeParse(candidate);
  if (!parsed.success) return NextResponse.json({ error: "invalid_entry" }, { status: 400, headers: privateHeaders });
  if (parsed.data.website) return NextResponse.json({ submitted: true }, { status: 202, headers: privateHeaders });
  const jar = await cookies();
  let token = jar.get(cookieName)?.value;
  const fresh = !token || !/^[A-Za-z0-9_-]{40,60}$/.test(token);
  if (fresh) token = randomBytes(32).toString("base64url");
  const submitterHash = hashToken(token!);
  const recent = await db.guestbookEntry.findFirst({ where: { submitterHash, createdAt: { gt: new Date(Date.now() - 60_000) } }, select: { id: true } });
  if (recent) return NextResponse.json({ error: "entry_rate_limited" }, { status: 429, headers: privateHeaders });
  await db.$transaction(async (tx) => {
    const entry = await tx.guestbookEntry.create({ data: { displayName: parsed.data.name, favouritePoem: parsed.data.favouritePoem || null, body: parsed.data.body, visibility: parsed.data.visibility, submitterHash }, select: { id: true } });
    await notifyActiveAdministrators(tx, { kind: "pending_guestbook", resourceId: entry.id, title: "A guestbook entry is waiting for review.", href: "/admin/guestbook?status=PENDING" });
  });
  const response = NextResponse.json({ submitted: true, pendingReview: true }, { status: 201, headers: privateHeaders });
  if (fresh) response.cookies.set(cookieName, token!, { httpOnly: true, secure: sessionCookieSecure(process.env.NODE_ENV, process.env.POEMS_TEST_MODE, requestHeaders.get("host")?.toLowerCase()), sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return response;
}
