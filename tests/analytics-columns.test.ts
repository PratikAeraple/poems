import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAnalyticsColumnPreference } from "../src/lib/analytics-columns";

test("visitor column preferences retain only unique in-range indexes", () => {
  assert.deepEqual(parseAnalyticsColumnPreference("[0,2,2,9,-1,1.5,\"1\"]", 4), [0, 2]);
  assert.equal(parseAnalyticsColumnPreference("[]", 4), null);
  assert.equal(parseAnalyticsColumnPreference("{\"columns\":[0]}", 4), null);
  assert.equal(parseAnalyticsColumnPreference("invalid", 4), null);
  assert.equal(parseAnalyticsColumnPreference("[0]", 0), null);
});
