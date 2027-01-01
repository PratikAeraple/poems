import assert from "node:assert/strict";
import { test } from "node:test";
import { latestCiStatus } from "../scripts/ci-status.mjs";

const revision = "a".repeat(40);
const run = (id: number, status: string, conclusion: string | null, createdAt: string, name = "CI") => ({ id, name, status, conclusion, created_at: createdAt, head_sha: revision });

test("release preflight cannot accept an older success while a newer exact-revision run is pending", () => {
  assert.equal(latestCiStatus({ workflow_runs: [run(1, "completed", "success", "2027-01-01T10:00:00Z"), run(2, "in_progress", null, "2027-01-01T11:00:00Z")] }, revision), "in_progress:pending");
});

test("release preflight reports the newest exact-revision CI failure", () => {
  assert.equal(latestCiStatus({ workflow_runs: [run(2, "completed", "failure", "2027-01-01T11:00:00Z"), run(1, "completed", "success", "2027-01-01T10:00:00Z")] }, revision), "completed:failure");
});

test("other workflows and source revisions cannot satisfy the CI release gate", () => {
  assert.equal(latestCiStatus({ workflow_runs: [run(3, "completed", "success", "2027-01-01T12:00:00Z", "Pages build and deployment"), { ...run(2, "completed", "success", "2027-01-01T11:00:00Z"), head_sha: "b".repeat(40) }] }, revision), "missing");
  assert.equal(latestCiStatus({}, revision), "invalid");
});
