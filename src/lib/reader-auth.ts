import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { sessionCookieSecure } from "@/lib/session-cookie";

export const readerSessionCookieName = "poems-reader-session";
const readerSessionLifetime = 1000 * 60 * 60 * 24 * 30;

export async function currentReader() {
  const raw = (await cookies()).get(readerSessionCookieName)?.value;
  if (!raw || !/^[A-Za-z0-9_-]{40,60}$/.test(raw)) return null;
  const session = await db.readerSession.findUnique({ where: { tokenHash: hashToken(raw) }, include: { reader: true } });
  if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.reader.verifiedAt || session.reader.disabledAt) return null;
  return { id: session.reader.id, email: session.reader.email, displayName: session.reader.displayName };
}

export async function newReaderSession(readerId: string) {
  const rawToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + readerSessionLifetime);
  await db.readerSession.create({ data: { readerId, tokenHash: hashToken(rawToken), expiresAt } });
  return { rawToken, expiresAt };
}

export function readerSessionCookieOptions(expiresAt: Date, nodeEnv?: string, testMode?: string, host?: string) {
  return { httpOnly: true, secure: sessionCookieSecure(nodeEnv, testMode, host), sameSite: "lax" as const, path: "/", expires: expiresAt };
}

export async function allowReaderAuthAttempt(action: "register" | "login" | "verify" | "reset" | "reset-complete" | "change-email" | "change-password", subject: string, limit = 5) {
  const keyHash = hashToken(`reader-auth-v1\0${action}\0${subject.toLowerCase()}`);
  const rows = await db.$queryRaw<Array<{ attempts: number }>>`
    INSERT INTO "ReaderAuthAttempt" ("keyHash", "action", "windowStartedAt", "attempts", "updatedAt")
    VALUES (${keyHash}, ${action}, NOW(), 1, NOW())
    ON CONFLICT ("keyHash") DO UPDATE SET
      "attempts" = CASE WHEN "ReaderAuthAttempt"."windowStartedAt" < NOW() - INTERVAL '1 hour' THEN 1 ELSE "ReaderAuthAttempt"."attempts" + 1 END,
      "windowStartedAt" = CASE WHEN "ReaderAuthAttempt"."windowStartedAt" < NOW() - INTERVAL '1 hour' THEN NOW() ELSE "ReaderAuthAttempt"."windowStartedAt" END,
      "updatedAt" = NOW()
    RETURNING "attempts"
  `;
  return Number(rows[0]?.attempts ?? limit + 1) <= limit;
}
