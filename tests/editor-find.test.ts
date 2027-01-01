import assert from "node:assert/strict";
import test from "node:test";
import { findEditorTextRanges, transformTextCase } from "../src/lib/editor-find";

test("editor find returns exact Unicode matches in document order and node coordinates", () => {
  const query = "ਸਤ ਸ੍ਰੀ ਅਕਾਲ";
  assert.deepEqual(findEditorTextRanges([
    { text: "पहली पंक्ति और फिर", position: 3 },
    { text: query, position: 27 },
    { text: query, position: 41 },
  ], query), [
    { from: 27, to: 27 + query.length },
    { from: 41, to: 41 + query.length },
  ]);
});

test("editor find handles empty or excessive search text and bounds match count", () => {
  assert.deepEqual(findEditorTextRanges([{ text: "aaaa", position: 1 }], ""), []);
  assert.deepEqual(findEditorTextRanges([{ text: "x", position: 1 }], "x".repeat(501)), []);
  assert.equal(findEditorTextRanges([{ text: "x".repeat(6000), position: 1 }], "x").length, 5000);
});

test("case tools transform Latin text while preserving Unicode scripts and punctuation", () => {
  assert.equal(transformTextCase("words by Simran", "upper"), "WORDS BY SIMRAN");
  assert.equal(transformTextCase("WORDS BY SIMRAN", "lower"), "words by simran");
  assert.equal(transformTextCase("words by simran · शब्द", "title"), "Words By Simran · शब्द");
});
