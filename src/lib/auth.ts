import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { sessionCookieNameFor } from "@/lib/session-cookie";

export const sessionCookieName = sessionCookieNameFor(process.env.POEMS_TEST_MODE);
const dayMs = 86_400_000;

export async function requireSameOrigin() {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  const host = requestHeaders.get("host");
  if (!origin || !host) throw new Error("Request origin could not be verified");
  const parsed = new URL(origin);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  const localHttpAllowed = parsed.protocol === "http:" && loopback && parsed.host.toLowerCase() === host.toLowerCase()
    && (process.env.NODE_ENV !== "production" || process.env.POEMS_TEST_MODE === "1");
  if (parsed.host.toLowerCase() !== host.toLowerCase() || (parsed.protocol !== "https:" && !localHttpAllowed)) {
    throw new Error("Cross-origin request rejected");
  }
}

export async function currentAdmin() {
  const cookieJar = await cookies();
  const token = cookieJar.get(sessionCookieName)?.value;
  if (!token || token.length < 40) return null;
  const session = await db.adminSession.findUnique({ where: { tokenHash: hashToken(token) }, include: { admin: true } });
  if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.admin.isActive) return null;
  return { id: session.admin.id, email: session.admin.email, displayName: session.admin.displayName, role: session.admin.role };
}

export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function createSession(adminId: string, remember: boolean = false) {
  const rawToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + (remember ? 30 : 7) * dayMs);
  await db.adminSession.create({ data: { tokenHash: hashToken(rawToken), adminId, expiresAt } });
  return { rawToken, expiresAt };
}
