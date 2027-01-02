import test from "node:test";
import assert from "node:assert/strict";
import { parseVerifiedGoogleProfile, readerGoogleAuthorizationUrl, readerGoogleConfig } from "../src/lib/reader-google-oauth";

const baseEnv = { PUBLIC_BASE_URL: "https://poems.example.test", POEMS_GOOGLE_CLIENT_ID: "client-id", POEMS_GOOGLE_CLIENT_SECRET: "private-client-secret" };

test("Google reader OAuth uses only the configured HTTPS site origin and a fixed callback", () => {
  const config = readerGoogleConfig(baseEnv);
  assert.ok(config);
  assert.equal(config.redirectUri, "https://poems.example.test/api/readers/google/callback");
  const url = readerGoogleAuthorizationUrl(config, "a".repeat(43), "b".repeat(43));
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(url.searchParams.get("redirect_uri"), config.redirectUri);
  assert.equal(url.searchParams.get("scope"), "openid email profile");
  assert.equal(url.searchParams.get("state"), "a".repeat(43));
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("code_challenge")?.length, 43);
  assert.equal(url.searchParams.has("client_secret"), false);
});

test("Google sign-in stays unavailable for incomplete, insecure, or cross-origin runtime configuration", () => {
  assert.equal(readerGoogleConfig({ ...baseEnv, POEMS_GOOGLE_CLIENT_SECRET: "" }), null);
  assert.equal(readerGoogleConfig({ ...baseEnv, PUBLIC_BASE_URL: "http://poems.example.test" }), null);
  assert.equal(readerGoogleConfig({ ...baseEnv, PUBLIC_BASE_URL: "https://poems.example.test/path" }), null);
  assert.equal(readerGoogleConfig({ ...baseEnv, PUBLIC_BASE_URL: "https://user:pass@poems.example.test" }), null);
});

test("Google profile acceptance requires a verified valid email and bounds display identity", () => {
  assert.equal(parseVerifiedGoogleProfile({ sub: "sub-1", email: "writer@example.test", email_verified: false, name: "Reader" }), null);
  assert.equal(parseVerifiedGoogleProfile({ sub: "sub-1", email: "not-an-email", email_verified: true }), null);
  assert.deepEqual(parseVerifiedGoogleProfile({ sub: "sub-1", email: "Writer@Example.test", email_verified: true, name: "  Simran\nPoet  " }), { subject: "sub-1", email: "writer@example.test", displayName: "Simran Poet" });
});
