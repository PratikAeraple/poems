import test from "node:test";
import assert from "node:assert/strict";
import { campaignSessionTrend } from "../src/lib/campaign-comparison";

test("campaign comparisons report bounded actual-session changes and empty periods honestly", () => {
  assert.equal(campaignSessionTrend(12, 10), "+20% vs previous period");
  assert.equal(campaignSessionTrend(4, 8), "-50% vs previous period");
  assert.equal(campaignSessionTrend(2, 0), "New activity this period");
  assert.equal(campaignSessionTrend(0, 0), "No activity in either period");
  assert.equal(campaignSessionTrend(4, null), "Comparison unavailable");
  assert.equal(campaignSessionTrend(Number.NaN, -1), "Comparison unavailable");
});
