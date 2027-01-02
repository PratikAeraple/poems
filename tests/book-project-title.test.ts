import test from "node:test";
import assert from "node:assert/strict";
import { duplicateBookProjectTitle } from "@/lib/book-project-title";

test("duplicate manuscript titles fit the database bound", () => {
  const title = duplicateBookProjectTitle("A title");
  assert.equal(title, "A title (copy)");
  assert.ok(Array.from(duplicateBookProjectTitle("a".repeat(180))).length <= 180);
});

test("duplicate title truncation preserves Unicode code points", () => {
  const title = duplicateBookProjectTitle(`${"a".repeat(173)}😀`);
  assert.equal(Array.from(title).length, 180);
  assert.ok(title.endsWith(" (copy)"));
  assert.ok(!title.includes("\uFFFD"));
});
