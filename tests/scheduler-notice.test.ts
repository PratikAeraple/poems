import test from "node:test";
import assert from "node:assert/strict";
import { schedulerFailureNotice } from "../src/lib/scheduler-notice";

test("scheduler failures create only a bounded, content-free admin notice", () => {
  const notice = schedulerFailureNotice("scheduled_publish", new Date("2027-01-02T04:30:00Z"));
  assert.deepEqual(notice, {
    kind: "scheduler_failure",
    resourceId: "scheduler:scheduled_publish:2027-01-01",
    title: "Scheduled publishing needs attention",
    href: "/admin/system/health",
  });
  assert.equal(schedulerFailureNotice("unrecognized-secret-task", new Date()), null);
  assert.equal(schedulerFailureNotice("reader_cleanup", new Date("invalid")), null);
});
