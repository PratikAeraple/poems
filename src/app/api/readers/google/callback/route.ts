import { randomBytes, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { readerSessionCookieName, readerSessionCookieOptions } from "@/lib/reader-auth";
import { parseVerifiedGoogleProfile, readerGoogleConfig } from "@/lib/reader-google-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const stateCookie = "poems-google-oauth-state";
const verifierCookie = "poems-google-oauth-verifier";

async function readBoundedJson(response: Response, limit = 16_384): Promise<unknown> {
  const statedLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(statedLength) && statedLength > limit) return null;
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  try {
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch { return null; }
}

function redirect(config: NonNullable<ReturnType<typeof readerGoogleConfig>>, path: string) {
  return NextResponse.redirect(new URL(path, config.siteOrigin), { headers });
}

export async function GET(request: NextRequest) {
  const config = readerGoogleConfig();
  if (!config) return NextResponse.json({ error: "google_sign_in_unavailable" }, { status: 404, headers });
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const cookieState = request.cookies.get(stateCookie)?.value ?? "";
  const verifier = request.cookies.get(verifierCookie)?.value ?? "";
  const responseFor = (path: string) => {
    const response = redirect(config, path);
    response.cookies.set(stateCookie, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/readers/google/callback", maxAge: 0 });
    response.cookies.set(verifierCookie, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/readers/google/callback", maxAge: 0 });
    return response;
  };
  const received = Buffer.from(state);
  const stored = Buffer.from(cookieState);
  if (!state || received.length !== stored.length || received.length !== 43 || !timingSafeEqual(received, stored) || !/^[A-Za-z0-9_-]{43}$/.test(verifier)) return responseFor("/account/login?google=invalid");
  const code = url.searchParams.get("code") ?? "";
  if (!code || code.length > 4096 || url.searchParams.has("error")) return responseFor("/account/login?google=cancelled");

  let profile: ReturnType<typeof parseVerifiedGoogleProfile>;
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(8_000),
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ code, client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri, grant_type: "authorization_code", code_verifier: verifier }),
    });
    if (!tokenResponse.ok) return responseFor("/account/login?google=unavailable");
    const token = await readBoundedJson(tokenResponse) as { access_token?: unknown } | null;
    if (!token || typeof token.access_token !== "string" || token.access_token.length > 8192) return responseFor("/account/login?google=unavailable");
    const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { cache: "no-store", signal: AbortSignal.timeout(8_000), headers: { Authorization: `Bearer ${token.access_token}`, Accept: "application/json" } });
    if (!profileResponse.ok) return responseFor("/account/login?google=unavailable");
    profile = parseVerifiedGoogleProfile(await readBoundedJson(profileResponse));
  } catch { return responseFor("/account/login?google=unavailable"); }
  if (!profile) return responseFor("/account/login?google=unavailable");

  let reader = await db.reader.findUnique({ where: { googleSubject: profile.subject } });
  if (!reader) {
    const emailOwner = await db.reader.findUnique({ where: { email: profile.email }, select: { id: true } });
    if (emailOwner) return responseFor("/account/login?google=use_password");
    try {
      reader = await db.reader.create({ data: { email: profile.email, displayName: profile.displayName, googleSubject: profile.subject, passwordHash: null, verifiedAt: new Date() } });
    } catch {
      reader = await db.reader.findUnique({ where: { googleSubject: profile.subject } });
      if (!reader) return responseFor("/account/login?google=unavailable");
    }
  }
  if (reader.disabledAt || !reader.verifiedAt) return responseFor("/account/login?google=unavailable");
  const rawToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60_000);
  await db.readerSession.create({ data: { readerId: reader.id, tokenHash: hashToken(rawToken), expiresAt } });
  const response = redirect(config, "/account?google=signed_in");
  response.cookies.set(stateCookie, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/readers/google/callback", maxAge: 0 });
  response.cookies.set(verifierCookie, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/readers/google/callback", maxAge: 0 });
  response.cookies.set(readerSessionCookieName, rawToken, readerSessionCookieOptions(expiresAt, process.env.NODE_ENV, process.env.POEMS_TEST_MODE, new URL(config.siteOrigin).host.toLowerCase()));
  return response;
}
