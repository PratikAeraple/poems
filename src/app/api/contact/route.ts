import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { sessionCookieSecure } from "@/lib/session-cookie";
import { readBoundedJson } from "@/lib/bounded-json";
import { notifyActiveAdministrators } from "@/lib/admin-notifications";

export const dynamic = "force-dynamic";
const cookieName = "poems-contact-browser";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const messageInput = z.object({ name: z.string().trim().min(1).max(80), email: z.email().max(254), subject: z.string().trim().min(1).max(180), message: z.string().trim().min(10).max(6000), website: z.string().max(160).optional() });

function sameOrigin(origin: string | null, host: string | null) {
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
  if (!sameOrigin(requestHeaders.get("origin"), requestHeaders.get("host"))) return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: privateHeaders });
  const body = await readBoundedJson(request, 10_000);
  if (!body.ok) return NextResponse.json({ error: body.reason === "too_large" ? "request_too_large" : "invalid_request" }, { status: body.reason === "too_large" ? 413 : 400, headers: privateHeaders });
  const candidate = body.value;
  const parsed = messageInput.safeParse(candidate);
  if (!parsed.success) return NextResponse.json({ error: "invalid_message" }, { status: 400, headers: privateHeaders });
  if (parsed.data.website) return NextResponse.json({ submitted: true }, { status: 202, headers: privateHeaders });
  const jar = await cookies();
  let token = jar.get(cookieName)?.value;
  const fresh = !token || !/^[A-Za-z0-9_-]{40,60}$/.test(token);
  if (fresh) token = randomBytes(32).toString("base64url");
  const submitterHash = hashToken(token!);
  const recent = await db.privateMessage.findFirst({ where: { submitterHash, createdAt: { gt: new Date(Date.now() - 60_000) } }, select: { id: true } });
  if (recent) return NextResponse.json({ error: "message_rate_limited" }, { status: 429, headers: privateHeaders });
  await db.$transaction(async (tx) => {
    const message = await tx.privateMessage.create({ data: { displayName: parsed.data.name, email: parsed.data.email.trim().toLowerCase(), subject: parsed.data.subject, body: parsed.data.message, submitterHash }, select: { id: true } });
    await notifyActiveAdministrators(tx, { kind: "private_message", resourceId: message.id, title: "A new private message is waiting in the inbox.", href: "/admin/messages?status=UNREAD" });
  });
  const response = NextResponse.json({ submitted: true }, { status: 201, headers: privateHeaders });
  if (fresh) response.cookies.set(cookieName, token!, { httpOnly: true, secure: sessionCookieSecure(process.env.NODE_ENV, process.env.POEMS_TEST_MODE, requestHeaders.get("host")?.toLowerCase()), sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return response;
}
