import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSavedPoems, toggleSavedPoem } from "../src/lib/saved-poems";

test("saved poem links validate slugs, deduplicate entries and preserve browser-local order", () => {
  const now = new Date("2027-01-01T12:00:00.000Z");
  const first = toggleSavedPoem([], { slug: "first-poem", title: "First" }, now);
  const both = toggleSavedPoem(first, { slug: "second-poem", title: "Second" }, now);
  assert.deepEqual(both.map((item) => item.slug), ["second-poem", "first-poem"]);
  assert.deepEqual(toggleSavedPoem(both, { slug: "second-poem", title: "Second" }, now).map((item) => item.slug), ["first-poem"]);
  assert.equal(parseSavedPoems([{ slug: "bad/slash", title: "Bad", savedAt: now.toISOString() }]).length, 0);
  assert.equal(parseSavedPoems([{ slug: "first-poem", title: "First", savedAt: now.toISOString() }, { slug: "first-poem", title: "Duplicate", savedAt: now.toISOString() }]).length, 1);
  assert.equal(parseSavedPoems({ slug: "not-an-array" }).length, 0);
});
