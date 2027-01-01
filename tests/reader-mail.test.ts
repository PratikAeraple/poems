import test from "node:test";
import assert from "node:assert/strict";
import { readerEmailConfigured } from "../src/lib/reader-mail";

test("reader email stays unavailable until all SMTP settings form a valid secure configuration", () => {
  assert.equal(readerEmailConfigured({}), false);
  const configured = { POEMS_SMTP_HOST: "mail.example.invalid", POEMS_SMTP_PORT: "587", POEMS_SMTP_USER: "test-user", POEMS_SMTP_PASSWORD: "test-only-password", POEMS_SMTP_FROM: "Words <readers@example.invalid>", POEMS_SMTP_SECURE: "false" };
  assert.equal(readerEmailConfigured(configured), true);
  assert.equal(readerEmailConfigured({ ...configured, POEMS_SMTP_PORT: "70000" }), false);
  assert.equal(readerEmailConfigured({ ...configured, POEMS_SMTP_HOST: "https://mail.invalid" }), false);
  assert.equal(readerEmailConfigured({ ...configured, POEMS_SMTP_FROM: "javascript:alert(1)" }), false);
  assert.equal(readerEmailConfigured({ ...configured, POEMS_SMTP_FROM: "Words <reader@example.invalid>\r\nBcc:other@example.invalid" }), false);
  assert.equal(readerEmailConfigured({ ...configured, POEMS_SMTP_SECURE: "sometimes" }), false);
});
