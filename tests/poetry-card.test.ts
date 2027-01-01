import assert from "node:assert/strict";
import { test } from "node:test";
import { CARD_FONTS, CARD_TEMPLATES, parseCustomCardTemplates } from "../src/lib/poetry-card";

test("card studio ships ten bounded multilingual templates and a controlled font list", () => {
  assert.equal(CARD_TEMPLATES.length, 10);
  assert.ok(CARD_FONTS.includes("'Noto Serif Devanagari'"));
  assert.ok(CARD_FONTS.includes("'Noto Serif Gurmukhi'"));
  assert.ok(CARD_FONTS.includes("'Noto Nastaliq Urdu'"));
});

test("custom card templates accept only bounded names, colours, fonts, and known decorations", () => {
  const valid = { id: "custom-abc123", name: "My paper", paper: "#ffffff", ink: "#111111", accent: "#733d46", font: "Georgia", mark: "paper" };
  const parsed = parseCustomCardTemplates([valid, { ...valid, id: "bad", font: "url(javascript:alert(1))" }, { ...valid, id: "custom-def456", paper: "red" }, { ...valid, id: "custom-ghi789", name: "   " }]);
  assert.deepEqual(parsed, [valid]);
  assert.equal(parseCustomCardTemplates({}).length, 0);
});
