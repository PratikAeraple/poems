import assert from "node:assert/strict";
import test from "node:test";
import { crossedScrollMilestones, estimatedScrollPercent } from "../src/lib/analytics-scroll";

test("scroll completion estimates a short page as fully visible", () => {
  assert.equal(estimatedScrollPercent(720, 800, 0), 100);
  assert.equal(estimatedScrollPercent(800, 800, 0), 100);
});

test("scroll completion is clamped and measured against the scrollable range", () => {
  assert.equal(estimatedScrollPercent(1800, 800, 500), 50);
  assert.equal(estimatedScrollPercent(1800, 800, 5000), 100);
  assert.equal(estimatedScrollPercent(Number.NaN, 800, 0), 0);
});

test("one large scroll update records every newly crossed milestone once", () => {
  assert.deepEqual(crossedScrollMilestones(0, 100), [25, 50, 75, 100]);
  assert.deepEqual(crossedScrollMilestones(50, 82), [75]);
  assert.deepEqual(crossedScrollMilestones(75, 75), []);
  assert.deepEqual(crossedScrollMilestones(90, 20), []);
});
