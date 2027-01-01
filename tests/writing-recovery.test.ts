import assert from "node:assert/strict";
import test from "node:test";
import { parseWritingRecovery, serializeWritingRecovery } from "../src/lib/writing-recovery";

test("session recovery round-trips bounded structured Unicode writing", () => {
  const value = { title: "Punjabi draft", slug: "punjabi-draft", language: "pa", savedAt: 1_700_000_000_000, document: { type: "doc" as const, content: [{ type: "paragraph", content: [{ type: "text", text: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ" }] }] } };
  const serialized = serializeWritingRecovery(value);
  assert.ok(serialized);
  assert.deepEqual(parseWritingRecovery(JSON.parse(serialized), value.savedAt), value);
});

test("recovery rejects stale, malformed, unsafe and oversized records", () => {
  const now = 1_700_000_000_000;
  const base = { title: "Draft", slug: "draft", language: "en", savedAt: now, document: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "text" }] }] } };
  assert.equal(parseWritingRecovery({ ...base, savedAt: now - 8 * 24 * 60 * 60_000 }, now), null);
  assert.equal(parseWritingRecovery({ ...base, document: { type: "doc", content: [{ type: "script", text: "unsafe" }] } }, now), null);
  assert.equal(serializeWritingRecovery({ ...base, document: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(130_000) }] }] } }), null);
});
