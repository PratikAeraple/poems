import test from "node:test";
import assert from "node:assert/strict";
import { adjustEditorFontSize, clampEditorFontSize, parseEditorFontSize } from "../src/lib/editor-font-size";

test("editor font sizes accept only integer pixel values within 8–96px", () => {
  assert.equal(parseEditorFontSize("24px"), 24);
  for (const value of ["7px", "97px", "1.5px", "24em", "24.5px", "inherit", ""]) assert.equal(parseEditorFontSize(value), null);
});

test("custom font sizing clamps adjustments and uses a readable base for unset text", () => {
  assert.equal(clampEditorFontSize(7), 8);
  assert.equal(clampEditorFontSize(96.4), 96);
  assert.equal(adjustEditorFontSize("96px", 1), 96);
  assert.equal(adjustEditorFontSize("8px", -1), 8);
  assert.equal(adjustEditorFontSize(null, 1), 20);
});
