import assert from "node:assert/strict";
import test from "node:test";
import { ANALYTICS_DETAIL_RETENTION_DAYS, analyticsDetailRetentionDays, analyticsRetentionCutoff, cohortReturnRates } from "../src/lib/analytics-retention";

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

test("retention chart rates use mature cohorts, cap invalid counts, and remain chronological", () => {
  const cohorts = [
    { week: "2026-12-14", mature7d: 2, returned7d: 1, mature30d: 0, returned30d: 0 },
    { week: "2026-12-07", mature7d: 4, returned7d: 8, mature30d: 4, returned30d: 1 },
    { week: "2026-11-30", mature7d: 0, returned7d: 0, mature30d: 5, returned30d: -1 },
  ];
  assert.deepEqual(cohortReturnRates(cohorts, 7), [
    { label: "2026-12-07", value: 100 },
    { label: "2026-12-14", value: 50 },
  ]);
  assert.deepEqual(cohortReturnRates(cohorts, 30), [
    { label: "2026-11-30", value: 0 },
    { label: "2026-12-07", value: 25 },
  ]);
});
