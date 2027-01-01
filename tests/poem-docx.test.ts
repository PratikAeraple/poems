import assert from "node:assert/strict";
import test from "node:test";
import JSZip from "jszip";
import { poemDocx } from "../src/lib/poem-docx";
import { poemPdf } from "../src/lib/poem-pdf";

test("Word export is a valid OOXML package preserving multilingual lines, blank stanzas and safe XML", async () => {
  const bytes = await poemDocx({ title: "ਇੱਕ <ਰਾਹ>", author: "Simran & Co", content: "ਪਹਿਲੀ ਲਾਈਨ\n\nਦੂਜੀ   ਲਾਈਨ\n", language: "pa" });
  const zip = await JSZip.loadAsync(bytes);
  const document = await zip.file("word/document.xml")?.async("string");
  const core = await zip.file("docProps/core.xml")?.async("string");
  assert.ok(document);
  assert.ok(core);
  assert.match(document, /ਇੱਕ &lt;ਰਾਹ&gt;/);
  assert.match(document, /ਪਹਿਲੀ ਲਾਈਨ/);
  assert.match(document, /ਦੂਜੀ   ਲਾਈਨ/);
  assert.match(document, /Noto Serif Gurmukhi/);
  assert.match(core, /Simran &amp; Co/);
  assert.equal((document.match(/<w:p>/g) ?? []).length >= 5, true);
  assert.equal((document.match(/<w:t xml:space="preserve"><\/w:t>/g) ?? []).length, 2);
});

test("Word export preserves safe rich marks and block spacing", async () => {
  const bytes = await poemDocx({ title: "A formatted poem", author: "Simran", content: "marked text", language: "en", document: { type: "doc", content: [{ type: "paragraph", attrs: { lineSpacing: "1.5", indentLevel: 2, textAlign: "center", spacingBefore: 12, spacingAfter: 24, textDirection: "rtl" }, content: [{ type: "text", text: "marked", marks: [{ type: "bold" }, { type: "underline" }, { type: "textStyle", attrs: { color: "#733d46", fontSize: "24px", fontFamily: "Georgia" } }] }, { type: "hardBreak" }, { type: "text", text: "next line", marks: [{ type: "superscript" }] }] }] } });
  const zip = await JSZip.loadAsync(bytes);
  const document = await zip.file("word/document.xml")?.async("string");
  assert.ok(document);
  assert.match(document, /<w:b\/><w:bCs\/>/);
  assert.match(document, /<w:u w:val="single"\/>/);
  assert.match(document, /<w:color w:val="733d46"\/>/);
  assert.match(document, /<w:spacing w:before="180" w:after="360" w:line="360"/);
  assert.match(document, /<w:ind w:left="720"\/>/);
  assert.match(document, /<w:jc w:val="center"\/>/);
  assert.match(document, /<w:bidi\/>/);
  assert.match(document, /<w:vertAlign w:val="superscript"\/>/);
  assert.match(document, /SHA-256 content checksum/);
});

test("Word export preserves a small rich table as a bordered Word table", async () => {
  const bytes = await poemDocx({ title: "A table", author: "Simran", content: "Language\tLine", language: "en", document: { type: "doc", content: [{ type: "table", content: [{ type: "tableRow", content: [
    { type: "tableHeader", attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null }, content: [{ type: "paragraph", content: [{ type: "text", text: "Language" }] }] },
    { type: "tableHeader", attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null }, content: [{ type: "paragraph", content: [{ type: "text", text: "Line" }] }] },
  ] }, { type: "tableRow", content: [
    { type: "tableCell", attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null }, content: [{ type: "paragraph", content: [{ type: "text", text: "Punjabi" }] }] },
    { type: "tableCell", attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null }, content: [{ type: "paragraph", content: [{ type: "text", text: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ" }] }] },
  ] }] }] } });
  const zip = await JSZip.loadAsync(bytes);
  const document = await zip.file("word/document.xml")?.async("string");
  assert.ok(document);
  assert.match(document, /<w:tbl>/);
  assert.match(document, /<w:tblBorders>/);
  assert.match(document, /Language/);
  assert.match(document, /ਸਤ ਸ੍ਰੀ ਅਕਾਲ/);
});

test("author PDF export builds a paginated PDF from multilingual poem blocks", async () => {
  const bytes = await poemPdf({ title: "ਇੱਕ Title", author: "Simran", content: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ — English\n\nदो पंक्तियाँ اردو", language: "pa", document: { type: "doc", content: [{ type: "paragraph", attrs: { lineSpacing: "1.5", indentLevel: 1 }, content: [{ type: "text", text: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ — English" }] }, { type: "paragraph", content: [{ type: "text", text: "दो पंक्तियाँ اردو" }] }] } });
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), "%PDF-");
  assert.ok(bytes.length > 2_000);
});
