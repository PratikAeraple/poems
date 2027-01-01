import assert from "node:assert/strict";
import { test } from "node:test";
import { boundedAnalyticsInteger } from "../src/lib/analytics-filters";

test("analytics numeric filters accept only bounded whole-number values", () => {
  assert.equal(boundedAnalyticsInteger(undefined, 1, 1000), null);
  assert.equal(boundedAnalyticsInteger("", 1, 1000), null);
  assert.equal(boundedAnalyticsInteger("1", 1, 1000), 1);
  assert.equal(boundedAnalyticsInteger("1000", 1, 1000), 1000);
  for (const value of ["0", "1001", "1.5", "-1", "1e2", "NaN", "12345", "<script>"]) {
    assert.equal(boundedAnalyticsInteger(value, 1, 1000), null, `rejected ${value}`);
  }
});
