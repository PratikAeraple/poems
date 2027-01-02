import test from "node:test";
import assert from "node:assert/strict";
import { parseAnalyticsVisitorSort } from "../src/lib/analytics-visitor-sort";

test("visitor sorting accepts only indexed fields and explicit directions", () => {
  assert.deepEqual(parseAnalyticsVisitorSort("countryCode", "asc"), { sort: "countryCode", direction: "asc" });
  assert.deepEqual(parseAnalyticsVisitorSort("lastSeenAt", "desc"), { sort: "lastSeenAt", direction: "desc" });
  assert.deepEqual(parseAnalyticsVisitorSort("reader.passwordHash", "drop table"), { sort: "lastSeenAt", direction: "desc" });
  assert.deepEqual(parseAnalyticsVisitorSort(undefined, undefined), { sort: "lastSeenAt", direction: "desc" });
});
