import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { analyticsPdf, analyticsXlsx } from "../src/lib/analytics-exports";

test("XLSX report uses inline text cells and neutralizes formula-like values", async () => {
  const bytes = await analyticsXlsx([["Title", "Views"], ["=2+2", 4], ["ਹੈਲੋ हिन्दी اردو", 2]], "Poem performance", "Last 30 days", "January 1, 2027");
  const zip = await JSZip.loadAsync(bytes);
  const worksheet = await zip.file("xl/worksheets/sheet1.xml")?.async("string");
  assert.ok(worksheet);
  assert.match(worksheet, /t="inlineStr"/);
  assert.match(worksheet, /&apos;=2\+2/);
  assert.doesNotMatch(worksheet, /<f>/);
  assert.match(worksheet, /ਹੈਲੋ हिन्दी اردو/);
  assert.match(worksheet, /Words by Simran/);
});

test("PDF reports are valid PDF documents and can render supported literary scripts", async () => {
  const bytes = await analyticsPdf([["Poem", "Views"], ["ਹੈਲੋ हिन्दी اردو", 3]], "Poem performance", "Last 30 days", "January 1, 2027");
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), "%PDF-");
  assert.ok(bytes.length > 5_000);
});
