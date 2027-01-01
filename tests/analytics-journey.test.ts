import test from "node:test";
import assert from "node:assert/strict";
import { buildInternalJourney } from "../src/lib/analytics-journey";

test("internal journey links adjacent consented pages without inventing external navigation", () => {
  const records = [
    { path: "/", title: "Home", category: "page", arrivedAt: new Date("2027-01-01T00:00:00Z"), activeSeconds: 4, elapsedSeconds: 5 },
    { path: "/poems/quiet", title: "Quiet", category: "poem", arrivedAt: new Date("2027-01-01T00:00:10Z"), activeSeconds: 9, elapsedSeconds: 12 },
    { path: "/collections/letters", title: "Letters", category: "collection", arrivedAt: new Date("2027-01-01T00:00:30Z"), activeSeconds: 3, elapsedSeconds: 4 },
  ];
  const journey = buildInternalJourney(records);
  assert.deepEqual(journey.map(({ order, path, previousPath, nextPath }) => ({ order, path, previousPath, nextPath })), [
    { order: 1, path: "/", previousPath: null, nextPath: "/poems/quiet" },
    { order: 2, path: "/poems/quiet", previousPath: "/", nextPath: "/collections/letters" },
    { order: 3, path: "/collections/letters", previousPath: "/poems/quiet", nextPath: null },
  ]);
  assert.deepEqual(buildInternalJourney([]), []);
});
