import test from "node:test";
import assert from "node:assert/strict";
import { detectImageType } from "../src/app/api/admin/media/route";
import { mediaFolderSchema } from "../src/lib/media-folder";

test("media upload accepts only recognized PNG, JPEG, and WebP signatures", () => {
  assert.deepEqual(detectImageType(Buffer.from("89504e470d0a1a0a", "hex")), { mime: "image/png", ext: "png" });
  assert.deepEqual(detectImageType(Buffer.from("ffd8ffdb", "hex")), { mime: "image/jpeg", ext: "jpg" });
  const webp = Buffer.from("524946460000000057454250", "hex");
  assert.deepEqual(detectImageType(webp), { mime: "image/webp", ext: "webp" });
  assert.equal(detectImageType(Buffer.from("<svg></svg>")), null);
  assert.equal(detectImageType(Buffer.from([0x89, 0x50, 0x4e])), null);
});

test("media folders accept bounded Unicode labels and reject paths or unsafe controls", () => {
  assert.equal(mediaFolderSchema.parse("Poetry cards"), "Poetry cards");
  assert.equal(mediaFolderSchema.parse("कविता संग्रह"), "कविता संग्रह");
  assert.equal(mediaFolderSchema.parse(""), "");
  assert.equal(mediaFolderSchema.safeParse("../private").success, false);
  assert.equal(mediaFolderSchema.safeParse("folder/name").success, false);
  assert.equal(mediaFolderSchema.safeParse("a".repeat(61)).success, false);
});
