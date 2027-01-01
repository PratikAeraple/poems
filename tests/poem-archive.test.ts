import assert from "node:assert/strict";
import { test } from "node:test";
import JSZip from "jszip";
import { buildPoemArchive } from "../src/lib/poem-archive";

test("author archive contains Unicode source, rich editor JSON, checksums and a deterministic manifest", async () => {
  const content = "ਸਤ ਸ੍ਰੀ ਅਕਾਲ\n\nاردو شعر";
  const poem = {
    id: "database-id-is-not-used-as-path",
    title: "Punjabi and Urdu / stanza",
    slug: "punjabi-urdu-stanza",
    content,
    contentJson: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: content }] }] },
    language: "pa",
    writingType: "poem",
    status: "DRAFT",
    visibility: "PRIVATE",
    originalDate: null,
    publishedAt: null,
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    updatedAt: new Date("2026-12-02T10:00:00.000Z"),
  };
  const bytes = await buildPoemArchive([poem], "Simran", new Date("2027-01-01T12:00:00.000Z"), [{ poemSlug: poem.slug, version: 1, title: poem.title, content, contentJson: poem.contentJson, sha256: "f".repeat(64), createdAt: new Date("2026-12-01T10:00:00.000Z"), administrator: "Test Owner" }]);
  const zip = await JSZip.loadAsync(bytes);
  const markdown = await zip.file("poems/punjabi-urdu-stanza.md")?.async("string");
  const exported = JSON.parse((await zip.file("poems/punjabi-urdu-stanza.json")?.async("string")) ?? "null") as { content: string; contentJson: unknown; visibility: string; revisionSha256: string };
  const manifest = JSON.parse((await zip.file("manifest.json")?.async("string")) ?? "null") as { poemCount: number; entries: Array<{ revisionSha256: string }>; revisionCount: number; revisions: Array<{ version: number; sha256: string }> };
  assert.match(markdown ?? "", /ਸਤ ਸ੍ਰੀ ਅਕਾਲ/);
  assert.match(markdown ?? "", /اردو شعر/);
  assert.equal(exported.content, content);
  assert.equal(exported.visibility, "PRIVATE");
  assert.ok(exported.contentJson);
  assert.equal(exported.revisionSha256.length, 64);
  assert.equal(manifest.poemCount, 1);
  assert.equal(manifest.entries[0]?.revisionSha256, exported.revisionSha256);
  assert.equal(manifest.revisionCount, 1);
  assert.equal(manifest.revisions[0]?.version, 1);
  assert.equal(manifest.revisions[0]?.sha256, "f".repeat(64));
  const revision = JSON.parse((await zip.file("revisions/punjabi-urdu-stanza/v1.json")?.async("string")) ?? "null") as { content: string; administrator: string; revisionSha256: string };
  assert.equal(revision.content, content);
  assert.equal(revision.administrator, "Test Owner");
  assert.equal(revision.revisionSha256, "f".repeat(64));
  assert.ok(zip.file("README.txt"));
});
