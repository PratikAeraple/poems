import assert from "node:assert/strict";
import test from "node:test";
import { isStoredReaderAvatar } from "../src/lib/reader-avatar";

test("reader avatar storage names accept only generated image filenames", () => {
  assert.equal(isStoredReaderAvatar("123e4567-e89b-12d3-a456-426614174000.png"), true);
  assert.equal(isStoredReaderAvatar("123e4567-e89b-12d3-a456-426614174000.webp"), true);
  assert.equal(isStoredReaderAvatar("../private.png"), false);
  assert.equal(isStoredReaderAvatar("avatar.svg"), false);
  assert.equal(isStoredReaderAvatar(null), false);
});
