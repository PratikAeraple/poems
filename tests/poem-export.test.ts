import test from "node:test";
import assert from "node:assert/strict";
import { poemExportMarkdown, poemExportRecord, poemExportText, type PoemExportSource } from "../src/lib/poem-export";

const poem: PoemExportSource = {
  id: "test-id", title: "ਸਿਰਲੇਖ", slug: "punjabi-poem", content: "ਪਹਿਲੀ ਲਾਈਨ\n\nਦੂਜੀ ਲਾਈਨ\nतीसरी पंक्ति",
  contentJson: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "ਪਹਿਲੀ ਲਾਈਨ", marks: [{ type: "bold" }] }] }] },
  language: "pa", writingType: "poem", status: "DRAFT", visibility: "PRIVATE", originalDate: new Date("2026-06-01T00:00:00.000Z"),
  publishedAt: null, createdAt: new Date("2026-06-01T00:00:00.000Z"), updatedAt: new Date("2026-06-02T00:00:00.000Z"),
};

test("author text and Markdown exports preserve Unicode and intentional stanza spacing", () => {
  assert.match(poemExportText(poem, "Simran"), /ਪਹਿਲੀ ਲਾਈਨ\n\nਦੂਜੀ ਲਾਈਨ\nतीसरी पंक्ति/u);
  assert.match(poemExportMarkdown(poem, "Simran"), /# ਸਿਰਲੇਖ/u);
  assert.match(poemExportMarkdown(poem, "Simran"), /Revision SHA-256: [a-f0-9]{64}/);
});

test("JSON export omits database identifiers and gives a stable content checksum", () => {
  const first = poemExportRecord(poem, "Simran");
  const second = poemExportRecord({ ...poem, id: "different-id" }, "Simran");
  assert.equal(first.revisionSha256, second.revisionSha256);
  assert.equal("id" in first, false);
  assert.equal(first.content, poem.content);
  assert.deepEqual(first.contentJson, poem.contentJson);
});
