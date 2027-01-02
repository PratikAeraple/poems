import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { readerGoogleAuthorizationUrl, readerGoogleConfig } from "@/lib/reader-google-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const config = readerGoogleConfig();
  if (!config) return NextResponse.json({ error: "google_sign_in_unavailable" }, { status: 404, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const response = NextResponse.redirect(readerGoogleAuthorizationUrl(config, state, verifier));
  response.headers.set("Cache-Control", "private, no-store");
  response.cookies.set("poems-google-oauth-state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/readers/google/callback", maxAge: 300 });
  response.cookies.set("poems-google-oauth-verifier", verifier, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/readers/google/callback", maxAge: 300 });
  return response;
}
