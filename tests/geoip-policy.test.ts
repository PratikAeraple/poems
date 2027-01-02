import assert from "node:assert/strict";
import test from "node:test";
import { classifyGeoDatabase, mayUseGeoDatabase } from "../src/lib/geoip-policy";

test("local GeoLite database status is bounded and becomes stale after 45 days", () => {
  const now = Date.parse("2027-01-01T12:00:00Z");
  assert.equal(classifyGeoDatabase(null, now).state, "missing");
  assert.equal(classifyGeoDatabase({ isFile: false, size: 10, modifiedAt: now }, now).state, "invalid");
  assert.equal(classifyGeoDatabase({ isFile: true, size: 0, modifiedAt: now }, now).state, "invalid");
  assert.deepEqual(classifyGeoDatabase({ isFile: true, size: 100, modifiedAt: now - 45 * 86_400_000 }, now), {
    state: "present", updatedAt: "2026-11-17T12:00:00.000Z", ageDays: 45,
  });
  assert.equal(classifyGeoDatabase({ isFile: true, size: 100, modifiedAt: now - 46 * 86_400_000 }, now).state, "stale");
});

test("geography cannot be used without a verified project origin and present city database", () => {
  assert.equal(mayUseGeoDatabase(false, "present"), false);
  assert.equal(mayUseGeoDatabase(true, "missing"), false);
  assert.equal(mayUseGeoDatabase(true, "invalid"), false);
  assert.equal(mayUseGeoDatabase(true, "stale"), false);
  assert.equal(mayUseGeoDatabase(true, "present"), true);
});
