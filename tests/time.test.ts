import test from "node:test";
import assert from "node:assert/strict";
import { torontoDateTimeInput } from "../src/lib/time";
import { analyticsAggregateDayRange } from "../src/lib/analytics-aggregate-dates";

test("scheduled editor fields use Toronto wall time across standard and daylight time", () => {
  assert.equal(torontoDateTimeInput(new Date("2026-01-15T13:05:00.000Z")), "2026-01-15T08:05");
  assert.equal(torontoDateTimeInput(new Date("2026-07-15T13:05:00.000Z")), "2026-07-15T09:05");
  assert.equal(torontoDateTimeInput(null), "");
});

test("analytics aggregate windows use inclusive Toronto calendar dates at DST boundaries", () => {
  const range = analyticsAggregateDayRange(new Date("2027-03-14T05:00:00.000Z"), new Date("2027-03-15T04:00:00.000Z"));
  assert.equal(range.gte.toISOString(), "2027-03-14T00:00:00.000Z");
  assert.equal(range.lte.toISOString(), "2027-03-14T00:00:00.000Z");
});
