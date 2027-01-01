import assert from "node:assert/strict";
import test from "node:test";
import { ANALYTICS_DETAIL_RETENTION_DAYS, analyticsDetailRetentionDays, analyticsRetentionCutoff } from "../src/lib/analytics-retention";

test("analytics retention is bounded and defaults safely for invalid stored values", () => {
  assert.equal(analyticsDetailRetentionDays(7), 7);
  assert.equal(analyticsDetailRetentionDays(365), 365);
  for (const value of [6, 366, 7.5, "90", null, {}, NaN]) assert.equal(analyticsDetailRetentionDays(value), ANALYTICS_DETAIL_RETENTION_DAYS);
});

test("retention cutoff uses the configured number of elapsed days", () => {
  const now = new Date("2027-01-01T12:00:00.000Z");
  assert.equal(analyticsRetentionCutoff(now, 30).toISOString(), "2026-12-02T12:00:00.000Z");
  assert.equal(analyticsRetentionCutoff(now, 900).toISOString(), analyticsRetentionCutoff(now, 90).toISOString());
});
