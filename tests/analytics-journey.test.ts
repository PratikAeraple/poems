import test from "node:test";
import assert from "node:assert/strict";
import { buildInternalFlows, buildInternalJourney } from "../src/lib/analytics-journey";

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

test("aggregate internal flows count only adjacent same-session page opens and bound results", () => {
  const records = [
    { sessionId: "s1", path: "/", arrivedAt: new Date("2027-01-01T00:00:00Z") },
    { sessionId: "s1", path: "/poems/a", arrivedAt: new Date("2027-01-01T00:01:00Z") },
    { sessionId: "s1", path: "/about", arrivedAt: new Date("2027-01-01T00:02:00Z") },
    { sessionId: "s2", path: "/", arrivedAt: new Date("2027-01-01T00:00:00Z") },
    { sessionId: "s2", path: "/poems/a", arrivedAt: new Date("2027-01-01T00:03:00Z") },
    { sessionId: "s2", path: "https://outside.example/", arrivedAt: new Date("2027-01-01T00:04:00Z") },
    { sessionId: "s3", path: "/", arrivedAt: new Date("2027-01-01T00:00:00Z") },
    { sessionId: "s3", path: "//outside.example/", arrivedAt: new Date("2027-01-01T00:01:00Z") },
  ];
  assert.deepEqual(buildInternalFlows(records), [
    { fromPath: "/", toPath: "/poems/a", visits: 2 },
    { fromPath: "/poems/a", toPath: "/about", visits: 1 },
  ]);
  assert.equal(buildInternalFlows(records, 1).length, 1);
});
