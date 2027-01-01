import assert from "node:assert/strict";
import test from "node:test";
import { trendCoordinates } from "../src/lib/analytics-chart";

test("trend coordinates preserve labels, clamp invalid counts and fit the plot", () => {
  const result = trendCoordinates([
    { label: "2026-12-30", value: -2 },
    { label: "2026-12-31", value: Number.NaN },
    { label: "2027-01-01", value: 8 },
  ]);
  assert.deepEqual(result.map(({ label, value }) => [label, value]), [
    ["2026-12-30", 0], ["2026-12-31", 0], ["2027-01-01", 8],
  ]);
  assert.ok(result.every((point) => point.x >= 34 && point.x <= 708 && point.y >= 18 && point.y <= 192));
  assert.ok(result[0].x < result[2].x);
});

test("trend coordinates centre one point and bound long series to the latest 30", () => {
  const single = trendCoordinates([{ label: "only", value: 0 }]);
  assert.equal(single.length, 1);
  assert.equal(single[0].x, 371);
  const many = trendCoordinates(Array.from({ length: 40 }, (_, index) => ({ label: String(index), value: index })));
  assert.equal(many.length, 30);
  assert.equal(many[0].label, "10");
  assert.equal(many.at(-1)?.label, "39");
});
