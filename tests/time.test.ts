import test from "node:test";
import assert from "node:assert/strict";
import { torontoDateTimeInput } from "../src/lib/time";

test("scheduled editor fields use Toronto wall time across standard and daylight time", () => {
  assert.equal(torontoDateTimeInput(new Date("2026-01-15T13:05:00.000Z")), "2026-01-15T08:05");
  assert.equal(torontoDateTimeInput(new Date("2026-07-15T13:05:00.000Z")), "2026-07-15T09:05");
  assert.equal(torontoDateTimeInput(null), "");
});
