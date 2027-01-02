import assert from "node:assert/strict";
import test from "node:test";
import { closedPrivacyRequestCutoff, PRIVACY_REQUEST_CLOSED_RETENTION_DAYS } from "../src/lib/privacy-request-retention";
import { privacyRequestTransitionAllowed } from "../src/lib/privacy-request-status";

test("closed privacy request retention defaults to 180 elapsed days", () => {
  const now = new Date("2027-01-02T12:00:00.000Z");
  assert.equal(closedPrivacyRequestCutoff(now).toISOString(), "2026-07-06T12:00:00.000Z");
  assert.equal(PRIVACY_REQUEST_CLOSED_RETENTION_DAYS, 180);
});

test("privacy request completion requires identity review and verified identity", () => {
  assert.equal(privacyRequestTransitionAllowed("RECEIVED", "COMPLETED"), false);
  assert.equal(privacyRequestTransitionAllowed("RECEIVED", "IDENTITY_VERIFIED"), false);
  assert.equal(privacyRequestTransitionAllowed("RECEIVED", "IDENTITY_CHECK"), true);
  assert.equal(privacyRequestTransitionAllowed("IDENTITY_CHECK", "IDENTITY_VERIFIED"), true);
  assert.equal(privacyRequestTransitionAllowed("IDENTITY_CHECK", "COMPLETED"), false);
  assert.equal(privacyRequestTransitionAllowed("IDENTITY_VERIFIED", "COMPLETED"), true);
  assert.equal(privacyRequestTransitionAllowed("COMPLETED", "DECLINED"), false);
});

test("privacy request retention clamps unsafe values and rejects non-integers", () => {
  const now = new Date("2027-01-02T12:00:00.000Z");
  assert.equal(closedPrivacyRequestCutoff(now, -5).toISOString(), "2027-01-01T12:00:00.000Z");
  assert.equal(closedPrivacyRequestCutoff(now, 10000).toISOString(), "2017-01-04T12:00:00.000Z");
  assert.equal(closedPrivacyRequestCutoff(now, 1.5).toISOString(), "2026-07-06T12:00:00.000Z");
});
