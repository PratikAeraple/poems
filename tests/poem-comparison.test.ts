import test from "node:test";
import assert from "node:assert/strict";
import { buildPoemComparisonRow } from "../src/lib/poem-comparison";

test("poem comparisons combine retained and archived counts without inventing rates", () => {
  const row = buildPoemComparisonRow({ id: "p1", title: "A poem", detailViews: 8, detailActiveSeconds: 80, averageScrollPercent: 62.4, archivedViews: 2, archivedActiveSeconds: 40, visibleCompletionEvents: 5, archivedCompletionEvents: 1, likes: 2, approvedComments: 1, shares: 1 });
  assert.equal(row.views, 10);
  assert.equal(row.activeSeconds, 120);
  assert.equal(row.averageActiveSeconds, 12);
  assert.equal(row.completionPercent, 60);
  assert.equal(row.engagementActions, 4);
  assert.equal(row.engagementPer100Views, 40);
  assert.equal(row.averageScrollPercent, 62.4);
});

test("poem comparisons keep unavailable ratios empty for zero views", () => {
  const row = buildPoemComparisonRow({ id: "p2", title: "No activity", detailViews: 0, detailActiveSeconds: 0, averageScrollPercent: null, archivedViews: 0, archivedActiveSeconds: 0, visibleCompletionEvents: 0, archivedCompletionEvents: 0, likes: 0, approvedComments: 0, shares: 0 });
  assert.equal(row.averageActiveSeconds, null);
  assert.equal(row.completionPercent, null);
  assert.equal(row.engagementPer100Views, null);
});
