import assert from "node:assert/strict";
import test from "node:test";
import { bestHistoricalReadingWindow } from "../src/lib/analytics-heatmap";

test("historical reading window stays unavailable below the evidence threshold", () => {
  assert.equal(bestHistoricalReadingWindow([{ weekday: 2, hour: 19, sessions: 19, activeSeconds: 900 }]), null);
});

test("historical reading window ranks measured active time and reports the selected slot", () => {
  const result = bestHistoricalReadingWindow([
    { weekday: 4, hour: 20, sessions: 8, activeSeconds: 400 },
    { weekday: 6, hour: 21, sessions: 6, activeSeconds: 540 },
    { weekday: 1, hour: 8, sessions: 3, activeSeconds: 900 },
  ], 15);
  assert.deepEqual(result, { weekday: "Saturday", hour: 21, sessions: 6, averageActiveSeconds: 90, totalSessions: 17 });
});

test("historical reading window resolves ties by session count then chronological order", () => {
  const result = bestHistoricalReadingWindow([
    { weekday: 5, hour: 12, sessions: 6, activeSeconds: 600 },
    { weekday: 3, hour: 10, sessions: 5, activeSeconds: 500 },
    { weekday: 2, hour: 9, sessions: 5, activeSeconds: 500 },
  ], 15);
  assert.equal(result?.weekday, "Friday");
  assert.equal(result?.hour, 12);
});
