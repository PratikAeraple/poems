import test from "node:test";
import assert from "node:assert/strict";
import { writingStats } from "../src/lib/writing-stats";

test("writing statistics preserve Unicode character counts and stanza boundaries", () => {
  assert.deepEqual(writingStats("ਸਤ ਸ੍ਰੀ ਅਕਾਲ\nਇਹ ਕਵਿਤਾ ਹੈ\n\nनमस्ते दुनिया"), {
    words: 8, characters: Array.from("ਸਤ ਸ੍ਰੀ ਅਕਾਲ\nਇਹ ਕਵਿਤਾ ਹੈ\n\nनमस्ते दुनिया").length,
    paragraphs: 3, stanzas: 2, readingMinutes: 1,
  });
});

test("empty and whitespace-only writing has no estimated reading time", () => {
  assert.deepEqual(writingStats(" \n\n "), { words: 0, characters: 4, paragraphs: 0, stanzas: 0, readingMinutes: 0 });
});
