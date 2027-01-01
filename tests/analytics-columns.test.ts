import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAnalyticsColumnOrder, parseAnalyticsColumnPreference } from "../src/lib/analytics-columns";

test("visitor column preferences retain only unique in-range indexes", () => {
  assert.deepEqual(parseAnalyticsColumnPreference("[0,2,2,9,-1,1.5,\"1\"]", 4), [0, 2]);
  assert.equal(parseAnalyticsColumnPreference("[]", 4), null);
  assert.equal(parseAnalyticsColumnPreference("{\"columns\":[0]}", 4), null);
  assert.equal(parseAnalyticsColumnPreference("invalid", 4), null);
  assert.equal(parseAnalyticsColumnPreference("[0]", 0), null);
});

test("visitor column order is unique, bounded, and appends columns added by a later release", () => {
  assert.deepEqual(parseAnalyticsColumnOrder("[3,1,3,99,-1,2.4]", 5), [3, 1, 0, 2, 4]);
  assert.deepEqual(parseAnalyticsColumnOrder("not-json", 3), [0, 1, 2]);
  assert.deepEqual(parseAnalyticsColumnOrder("[2,0]", 3), [2, 0, 1]);
  assert.deepEqual(parseAnalyticsColumnOrder(null, 0), []);
});
