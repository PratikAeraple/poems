import assert from "node:assert/strict";
import test from "node:test";
import { mergeRetainedAndArchived, percentChange, previousPeriodWindow, uniqueComparisonIsComplete } from "../src/lib/analytics-comparison";

test("archived reporting adds to retained detail without negative inputs", () => {
  assert.equal(mergeRetainedAndArchived(12, 8), 20);
  assert.equal(mergeRetainedAndArchived(-1, 4), 4);
});

test("period comparison supports totals preserved by daily archives", () => {
  const retainedPoemViews = 12;
  const archivedPoemViews = 8;
  const retainedActiveSeconds = 750;
  const archivedActiveSeconds = 250;
  assert.equal(mergeRetainedAndArchived(retainedPoemViews, archivedPoemViews), 20);
  assert.equal(mergeRetainedAndArchived(retainedActiveSeconds, archivedActiveSeconds), 1000);
  assert.equal(Math.round(mergeRetainedAndArchived(9, 3) / mergeRetainedAndArchived(20, 0) * 100), 60);
});

test("unique visitor comparisons are withheld when a period crosses detail retention", () => {
  const cutoff = new Date("2026-12-01T00:00:00Z");
  assert.equal(uniqueComparisonIsComplete(new Date("2026-12-01T00:00:00Z"), cutoff), true);
  assert.equal(uniqueComparisonIsComplete(new Date("2026-11-30T23:59:59Z"), cutoff), false);
});

test("report comparison creates an adjacent equal-duration previous window", () => {
  const from = new Date("2026-11-02T05:00:00.000Z");
  const to = new Date("2026-11-09T05:00:00.000Z");
  const previous = previousPeriodWindow(from, to);
  assert.deepEqual(previous, { from: new Date("2026-10-26T05:00:00.000Z"), to: from });
  assert.equal(previousPeriodWindow(null, to), null);
  assert.equal(previousPeriodWindow(to, from), null);
  assert.equal(previousPeriodWindow(new Date(to.getTime() - 367 * 86_400_000), to), null);
});

test("report percent comparisons are bounded and clear for an empty prior period", () => {
  assert.equal(percentChange(12, 8), "+50%");
  assert.equal(percentChange(4, 8), "-50%");
  assert.equal(percentChange(1, 0), "New activity");
  assert.equal(percentChange(0, 0), "0%");
  assert.equal(percentChange(Number.NaN, 0), "0%");
});
