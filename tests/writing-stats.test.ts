import test from "node:test";
import assert from "node:assert/strict";
import { formatWritingDuration, writingStats } from "../src/lib/writing-stats";

test("writing statistics preserve Unicode character counts and stanza boundaries", () => {
  assert.deepEqual(writingStats("ਸਤ ਸ੍ਰੀ ਅਕਾਲ\nਇਹ ਕਵਿਤਾ ਹੈ\n\nनमस्ते दुनिया"), {
    words: 8, characters: Array.from("ਸਤ ਸ੍ਰੀ ਅਕਾਲ\nਇਹ ਕਵਿਤਾ ਹੈ\n\nनमस्ते दुनिया").length,
    paragraphs: 3, stanzas: 2, readingMinutes: 1,
  });
});

test("empty and whitespace-only writing has no estimated reading time", () => {
  assert.deepEqual(writingStats(" \n\n "), { words: 0, characters: 4, paragraphs: 0, stanzas: 0, readingMinutes: 0 });
});

test("active writing duration stays non-negative and readable", () => {
  assert.equal(formatWritingDuration(0), "0s");
  assert.equal(formatWritingDuration(7.9), "7s");
  assert.equal(formatWritingDuration(65), "1m 05s");
  assert.equal(formatWritingDuration(-4), "0s");
  assert.equal(formatWritingDuration(Number.NaN), "0s");
});
