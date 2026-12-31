import test from "node:test";
import assert from "node:assert/strict";
import { sessionCookieNameFor, sessionCookieSecure } from "../src/lib/session-cookie";

test("session cookies remain Secure in production except isolated loopback browser tests", () => {
  assert.equal(sessionCookieSecure("production", undefined, "poems.brutehack.com"), true);
  assert.equal(sessionCookieSecure("production", "1", "poems.brutehack.com"), true);
  assert.equal(sessionCookieSecure("production", "1", "localhost:3000"), false);
  assert.equal(sessionCookieSecure("production", "1", "127.0.0.1:3000"), false);
  assert.equal(sessionCookieSecure("development", undefined, "localhost:3000"), false);
  assert.equal(sessionCookieNameFor(undefined), "__Host-poems-session");
  assert.equal(sessionCookieNameFor("1"), "poems-test-session");
});
