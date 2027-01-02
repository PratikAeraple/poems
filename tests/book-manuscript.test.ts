import assert from "node:assert/strict";
import { test } from "node:test";
import JSZip from "jszip";
import { manuscriptDocx, manuscriptEpub, manuscriptMarkdown, manuscriptPdf, manuscriptPlainText, manuscriptTrimDimensions, type Manuscript } from "../src/lib/book-manuscript";

const sample: Manuscript = {
  title: "Letters & Light",
  subtitle: "A small collection",
  authorName: "Simran",
  dedication: "For readers <with patience>",
  preface: "A note before the poems.\nKeep the blank line.",
  acknowledgements: "Thank you, readers.",
  copyrightNotice: "© 2027 Simran. All rights reserved.",
  biography: "A short author note.",
  trimSize: "5x8",
  sections: [{ title: "Chapter One", entries: [
    { title: "A Punjabi poem", content: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ\n\nਦੂਜੀ ਪੰਕਤੀ", language: "pa", startOnNewPage: true },
    { title: "A note", content: "<script>not markup</script>", language: "en", startOnNewPage: false },
    { title: "اردو", content: "یہ ایک نظم ہے", language: "ur", startOnNewPage: true },
  ] }],
};

test("manuscript text exports preserve Unicode and stanza spacing", () => {
  assert.match(manuscriptPlainText(sample), /ਸਤ ਸ੍ਰੀ ਅਕਾਲ\n\nਦੂਜੀ ਪੰਕਤੀ/u);
  assert.match(manuscriptMarkdown(sample), /## A Punjabi poem/);
  assert.match(manuscriptMarkdown(sample), /اردو/u);
  assert.match(manuscriptPlainText(sample), /Preface\nA note before the poems\.\nKeep the blank line\./u);
  assert.match(manuscriptMarkdown(sample), /# Acknowledgements\n\nThank you, readers\./u);
  assert.match(manuscriptPlainText(sample), /© 2027 Simran\. All rights reserved\./u);
  assert.deepEqual(manuscriptTrimDimensions("5x8"), [360, 576]);
  assert.deepEqual(manuscriptTrimDimensions("unsafe"), [432, 648]);
});

test("EPUB export is a stored-mimetype ZIP with escaped XHTML, navigation and RTL metadata", async () => {
  const output = await manuscriptEpub(sample, "6c6cae4c-b94e-4c50-997d-4a18e9cf1bd0");
  const zip = await JSZip.loadAsync(output);
  assert.equal(await zip.file("mimetype")?.async("string"), "application/epub+zip");
  assert.equal(Buffer.from(output).readUInt16LE(8), 0); // First local entry is the required uncompressed mimetype file.
  const content = await zip.file("OEBPS/content.opf")?.async("string");
  const frontmatter = await zip.file("OEBPS/frontmatter.xhtml")?.async("string");
  const titlepage = await zip.file("OEBPS/titlepage.xhtml")?.async("string");
  const nav = await zip.file("OEBPS/nav.xhtml")?.async("string");
  const punjabi = await zip.file("OEBPS/text/chapter-0001.xhtml")?.async("string");
  const unsafe = await zip.file("OEBPS/text/chapter-0002.xhtml")?.async("string");
  const urdu = await zip.file("OEBPS/text/chapter-0003.xhtml")?.async("string");
  assert.match(content ?? "", /dcterms:modified/);
  assert.match(content ?? "", /idref="frontmatter"/);
  assert.match(frontmatter ?? "", /A note before the poems/);
  assert.match(frontmatter ?? "", /Acknowledgements/);
  assert.match(titlepage ?? "", /© 2027 Simran/);
  assert.match(nav ?? "", /Chapter One — A Punjabi poem/);
  assert.match(punjabi ?? "", /ਸਤ ਸ੍ਰੀ ਅਕਾਲ/u);
  assert.match(unsafe ?? "", /&lt;script&gt;not markup&lt;\/script&gt;/);
  assert.doesNotMatch(unsafe ?? "", /<script>/);
  assert.match(urdu ?? "", /dir="rtl"/);
});

test("EPUB refuses empty projects and DOCX preserves print trim and page breaks", async () => {
  await assert.rejects(() => manuscriptEpub({ ...sample, sections: [{ title: "Empty", entries: [] }] }, "id"), /one and 500/u);
  const zip = await JSZip.loadAsync(await manuscriptDocx(sample));
  const xml = await zip.file("word/document.xml")?.async("string");
  const relationships = await zip.file("word/_rels/document.xml.rels")?.async("string");
  assert.match(xml ?? "", /w:w="7200" w:h="11520"/);
  assert.match(relationships ?? "", /relationships\/styles/);
  assert.match(xml ?? "", /w:pageBreakBefore/);
  assert.match(xml ?? "", /A note before the poems/);
  assert.match(xml ?? "", /Thank you, readers/);
  assert.match(xml ?? "", /© 2027 Simran/);
  assert.match(xml ?? "", /ਸਤ ਸ੍ਰੀ ਅਕਾਲ/u);
  assert.match(xml ?? "", /&lt;script&gt;not markup&lt;\/script&gt;/);
});

test("print PDF export uses the selected physical trim dimensions", async () => {
  const pdf = Buffer.from(await manuscriptPdf(sample));
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.match(pdf.toString("latin1"), /\/MediaBox\s*\[0 0 360 576\]/);
});
