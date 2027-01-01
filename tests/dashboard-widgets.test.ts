import assert from "node:assert/strict";
import test from "node:test";
import { normalizeDashboardWidgetPreference } from "../src/components/dashboard-widgets";

test("dashboard widget preferences keep known unique IDs and append new widgets", () => {
  assert.deepEqual(normalizeDashboardWidgetPreference({ order: ["recent", "missing", "recent"], hidden: ["queue", "queue", "missing"] }, ["metrics", "queue", "recent"]), {
    order: ["recent", "metrics", "queue"],
    hidden: ["queue"],
  });
});

test("dashboard widget preferences recover from malformed values", () => {
  assert.deepEqual(normalizeDashboardWidgetPreference(null, ["metrics", "queue"]), { order: ["metrics", "queue"], hidden: [] });
  assert.deepEqual(normalizeDashboardWidgetPreference({ order: "bad", hidden: {} }, ["metrics"]), { order: ["metrics"], hidden: [] });
});
