import assert from "node:assert/strict";
import test from "node:test";

process.env.POEMS_TOTP_ENCRYPTION_KEY = Buffer.alloc(32, 17).toString("base64");
import { classifyDevice, countryFromCloudflareHeader, parseConsent, safeUtm, sanitizedPath, signAnalyticsValue, sourceFrom, validDimension, verifyAnalyticsValue } from "../src/lib/analytics-security";
import { analyticsWindow } from "../src/lib/analytics-report";
import { analyticsCsv } from "../src/lib/analytics-csv";
import { readBoundedJson } from "../src/lib/bounded-json";
import { analyticsInactivityCutoff, analyticsRetentionCutoff } from "../src/lib/analytics-retention";

test("analytics identifiers and consent choices require a valid purpose-bound signature", () => {
  const now = Date.now();
  const accepted = signAnalyticsValue("consent", `accepted:${now}`);
  assert.equal(parseConsent(accepted, now), "accepted");
  assert.equal(parseConsent(signAnalyticsValue("consent", `declined:${now}`), now), "declined");
  assert.equal(parseConsent(accepted.slice(0, -1) + "x", now), null);
  assert.equal(verifyAnalyticsValue("visitor", accepted), null);
  assert.equal(parseConsent(signAnalyticsValue("consent", `accepted:${now - 370 * 86_400_000}`), now), null);
});

test("analytics paths remove query strings and reject external or malformed paths", () => {
  assert.equal(sanitizedPath("/poems/a?email=private#part"), "/poems/a");
  assert.equal(sanitizedPath("//outside.example/a"), null);
  assert.equal(sanitizedPath("/a\\b"), null);
  assert.equal(sanitizedPath("/a\n"), null);
});

test("device and country fields are bounded and unavailable values stay unknown", () => {
  assert.deepEqual(classifyDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"), { bot: false, deviceType: "mobile", browser: "Safari", operatingSystem: "iOS" });
  assert.equal(classifyDevice("Googlebot/2.1").bot, true);
  assert.equal(countryFromCloudflareHeader("ca"), "CA");
  assert.equal(countryFromCloudflareHeader("XX"), null);
  assert.equal(countryFromCloudflareHeader("T1"), null);
  assert.equal(validDimension(390), 390);
  assert.equal(validDimension(-1), null);
  assert.equal(validDimension(10_001), null);
});

test("campaign data is allowlisted and referring URLs reduce to hostnames", () => {
  assert.equal(safeUtm("instagram_story-01"), "instagram_story-01");
  assert.equal(safeUtm("https://evil.example/?secret=x"), null);
  assert.equal(sourceFrom("https://www.instagram.com/reel/abc?private=x", null), "instagram");
  assert.equal(sourceFrom("https://reader.example/sensitive/path", null), "reader.example");
  assert.equal(sourceFrom(null, null), "direct");
});

test("analytics ranges are bounded and rolling windows use the requested UTC instants", () => {
  const now = new Date("2026-12-31T18:00:00.000Z");
  const lastWeek = analyticsWindow("7d", now);
  assert.equal(lastWeek.from?.toISOString(), "2026-12-24T18:00:00.000Z");
  assert.equal(lastWeek.to.toISOString(), now.toISOString());
  const unsupported = analyticsWindow("../../private", now);
  assert.equal(unsupported.label, "Last 30 days");
  assert.equal(unsupported.from?.toISOString(), "2026-12-01T18:00:00.000Z");
});

test("calendar reporting windows use Toronto week, month, and year boundaries across DST", () => {
  const now = new Date("2026-03-10T16:00:00.000Z");
  const thisWeek = analyticsWindow("week", now);
  assert.equal(thisWeek.label, "This week · Toronto");
  assert.equal(thisWeek.from?.toISOString(), "2026-03-09T04:00:00.000Z");
  const lastWeek = analyticsWindow("last-week", now);
  assert.equal(lastWeek.from?.toISOString(), "2026-03-02T05:00:00.000Z");
  assert.equal(lastWeek.to.toISOString(), "2026-03-09T04:00:00.000Z");
  const thisMonth = analyticsWindow("month", now);
  assert.equal(thisMonth.from?.toISOString(), "2026-03-01T05:00:00.000Z");
  const lastMonth = analyticsWindow("last-month", now);
  assert.equal(lastMonth.from?.toISOString(), "2026-02-01T05:00:00.000Z");
  assert.equal(lastMonth.to.toISOString(), thisMonth.from?.toISOString());
  const thisYear = analyticsWindow("year", now);
  assert.equal(thisYear.from?.toISOString(), "2026-01-01T05:00:00.000Z");
  const lastYear = analyticsWindow("last-year", now);
  assert.equal(lastYear.from?.toISOString(), "2025-01-01T05:00:00.000Z");
  assert.equal(lastYear.to.toISOString(), thisYear.from?.toISOString());
});

test("custom report days use Toronto midnight across daylight-saving changes and cap range size", () => {
  const springDay = analyticsWindow("custom", new Date("2026-03-10T12:00:00Z"), "2026-03-08", "2026-03-08");
  assert.equal(springDay.from?.toISOString(), "2026-03-08T05:00:00.000Z");
  assert.equal(springDay.to.toISOString(), "2026-03-09T04:00:00.000Z");
  const tooWide = analyticsWindow("custom", new Date("2026-03-10T12:00:00Z"), "2024-01-01", "2026-03-10");
  assert.equal(tooWide.label, "Last 30 days");
});

test("aggregate CSV neutralizes spreadsheet formulas and quotes fields", () => {
  assert.equal(analyticsCsv([["name", "value"], ["=HYPERLINK(\"https://bad\")", "a,b"]]), '"name","value"\r\n"\'=HYPERLINK(""https://bad"")","a,b"\r\n');
});

test("JSON request bodies are byte-bounded even when content length is missing", async () => {
  const good = await readBoundedJson(new Request("https://example.test", { method: "POST", body: JSON.stringify({ choice: "accepted" }) }), 64);
  assert.deepEqual(good, { ok: true, value: { choice: "accepted" } });
  const large = await readBoundedJson(new Request("https://example.test", { method: "POST", body: JSON.stringify({ value: "x".repeat(100) }) }), 64);
  assert.deepEqual(large, { ok: false, reason: "too_large" });
  const malformed = await readBoundedJson(new Request("https://example.test", { method: "POST", body: "{" }), 64);
  assert.deepEqual(malformed, { ok: false, reason: "invalid_json" });
});

test("retention and idle-session thresholds are deterministic UTC instants", () => {
  const now = new Date("2026-12-31T18:00:00.000Z");
  assert.equal(analyticsRetentionCutoff(now).toISOString(), "2026-10-02T18:00:00.000Z");
  assert.equal(analyticsInactivityCutoff(now).toISOString(), "2026-12-31T17:30:00.000Z");
});
