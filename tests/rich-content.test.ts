import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { legacyTextToRich, parseRichDocument, plainTextFromRich, RichPoem, richMediaIds } from "../src/lib/rich-content";

test("legacy multilingual line and stanza formatting round trips exactly", () => {
  const text = "ਪਹਿਲੀ ਲਾਈਨ\nਦੂਜੀ ਲਾਈਨ\n\nएक और पंक्ति\n\nاردو — خیال";
  assert.equal(plainTextFromRich(legacyTextToRich(text)), text);
});

test("rich poem rendering keeps the allowed formatting and text without accepting HTML", () => {
  const document = parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "<script>not markup</script>", marks: [{ type: "bold" }, { type: "textStyle", attrs: { fontFamily: "Georgia", color: "#733d46" } }] }] }] });
  assert.ok(document);
  const html = renderToStaticMarkup(createElement(RichPoem, { document }));
  assert.match(html, /<strong>/);
  assert.match(html, /&lt;script&gt;not markup&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test("editor default null attributes and list starts round-trip", () => {
  const document = parseRichDocument({ type: "doc", content: [{ type: "paragraph", attrs: { textAlign: null }, content: [{ type: "text", text: "A line", marks: [{ type: "textStyle", attrs: { color: null, fontFamily: null } }] }] }, { type: "orderedList", attrs: { start: 1 }, content: [{ type: "listItem", content: [{ type: "paragraph", attrs: { textAlign: null }, content: [{ type: "text", text: "A list item" }] }] }] }] });
  assert.ok(document);
  assert.equal(plainTextFromRich(document), "A line\n\n1. A list item");
});

test("font sizing is restricted to a bounded pixel range", () => {
  assert.ok(parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "large", marks: [{ type: "textStyle", attrs: { fontSize: "96px" } }] }] }] }));
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "unsafe", marks: [{ type: "textStyle", attrs: { fontSize: "2000px" } }] }] }] }), null);
});

test("all six heading levels and safe highlight colors render as semantic markup", () => {
  const document = parseRichDocument({ type: "doc", content: [{ type: "heading", attrs: { level: 6 }, content: [{ type: "text", text: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", marks: [{ type: "highlight", attrs: { color: "#f5d76e" } }] }] }] });
  assert.ok(document);
  const html = renderToStaticMarkup(createElement(RichPoem, { document }));
  assert.match(html, /^<h6>/);
  assert.match(html, /background-color:#f5d76e/);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "heading", attrs: { level: 7 }, content: [] }] }), null);
});

test("superscript and subscript marks render as semantic allowlisted markup", () => {
  const content = parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [
    { type: "text", text: "2", marks: [{ type: "superscript" }] },
    { type: "text", text: "H", marks: [{ type: "subscript" }] },
  ] }] });
  assert.ok(content);
  const rendered = renderToStaticMarkup(createElement(RichPoem, { document: content }));
  assert.match(rendered, /<sup>2<\/sup>/);
  assert.match(rendered, /<sub>H<\/sub>/);
});

test("paragraph spacing and indentation use a bounded safe formatting allowlist", () => {
  const content = parseRichDocument({ type: "doc", content: [{ type: "paragraph", attrs: { lineSpacing: "1.5", indentLevel: 2, spacingBefore: 12, spacingAfter: 24 , textDirection: "rtl" }, content: [{ type: "text", text: "A measured stanza" }] }] });
  assert.ok(content);
  const rendered = renderToStaticMarkup(createElement(RichPoem, { document: content }));
  assert.match(rendered, /line-height:1\.5/);
  assert.match(rendered, /margin-inline-start:2em/);
  assert.match(rendered, /margin-block-start:12px/);
  assert.match(rendered, /margin-block-end:24px/);
  assert.match(rendered, /dir="rtl"/);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "paragraph", attrs: { lineSpacing: "calc\(100vh\)", indentLevel: 99, spacingBefore: 999, textDirection: "<bidi>" }, content: [] }] }), null);
});

test("unsupported nodes, unsafe styles, unsafe links, and excessive text are rejected", () => {
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "image", attrs: { src: "javascript:alert(1)" } }] }), null);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "paragraph", attrs: { style: "color:red" }, content: [] }] }), null);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "safe", marks: [{ type: "textStyle", attrs: { fontFamily: "url(javascript:alert(1))" } }] }] }] }), null);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "unsafe", marks: [{ type: "link", attrs: { href: "javascript:alert(1)", target: "_blank", rel: "noopener noreferrer nofollow", class: null } }] }] }] }), null);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(60_001) }] }] }), null);
});

test("literary links render only internal poem paths or safe HTTPS destinations", () => {
  const content = parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Read another poem", marks: [{ type: "link", attrs: { href: "/poems/a-quiet-night", target: "_blank", rel: "noopener noreferrer nofollow", class: null } }] }] }] });
  assert.ok(content);
  const html = renderToStaticMarkup(createElement(RichPoem, { document: content }));
  assert.match(html, /href="\/poems\/a-quiet-night"/);
  assert.match(html, /rel="noopener noreferrer nofollow"/);
  const external = parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Author source", marks: [{ type: "link", attrs: { href: "https://example.invalid/" } }] }] }] });
  assert.ok(external);
  assert.match(renderToStaticMarkup(createElement(RichPoem, { document: external })), /href="https:\/\/example\.invalid\/"/);
  for (const href of ["javascript:alert(1)", "http://example.invalid", "//example.invalid", "mailto:reader@example.invalid", "https://user:pass@example.invalid/"]) {
    assert.equal(parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "unsafe", marks: [{ type: "link", attrs: { href } }] }] }] }), null, href);
  }
});

test("editor link title defaults and bounded accessible link titles round-trip safely", () => {
  const document = parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Read the poem", marks: [{ type: "link", attrs: { href: "/poems/a-quiet-night", target: "_blank", rel: "noopener noreferrer nofollow", class: null, title: null } }] }] }] });
  assert.ok(document);
  assert.match(renderToStaticMarkup(createElement(RichPoem, { document })), /href="\/poems\/a-quiet-night"/);
  const titled = parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Read the poem", marks: [{ type: "link", attrs: { href: "/poems/a-quiet-night", title: "A quiet night" } }] }] }] });
  assert.ok(titled);
  assert.match(renderToStaticMarkup(createElement(RichPoem, { document: titled })), /title="A quiet night"/);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Read", marks: [{ type: "link", attrs: { href: "/poems/a-quiet-night", title: "x".repeat(201) } }] }] }] }), null);
});

test("structured poem images accept only internal media references and render safe captions", () => {
  const content = parseRichDocument({ type: "doc", content: [{ type: "poemImage", attrs: { src: "/api/media/clx0123456789abcdefghijkl", alt: "A quiet sky", caption: "After the rain" } }] });
  assert.ok(content);
  assert.deepEqual(richMediaIds(content), ["clx0123456789abcdefghijkl"]);
  assert.equal(plainTextFromRich(content), "[Image: After the rain]");
  const rendered = renderToStaticMarkup(createElement(RichPoem, { document: content }));
  assert.match(rendered, /<figure class="poem-inline-image">/);
  assert.match(rendered, /alt="A quiet sky"/);
  assert.match(rendered, /After the rain/);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "poemImage", attrs: { src: "https://outside.invalid/photo.png", alt: "", caption: "" } }] }), null);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "poemImage", attrs: { src: "/api/media/clx0123456789abcdefghijkl", alt: "", caption: "", onError: "alert(1)" } }] }), null);
});

test("bounded structured tables render semantically and preserve a readable text export", () => {
  const document = parseRichDocument({ type: "doc", content: [{ type: "table", content: [
    { type: "tableRow", content: [
      { type: "tableHeader", attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null }, content: [{ type: "paragraph", content: [{ type: "text", text: "Language" }] }] },
      { type: "tableHeader", attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null }, content: [{ type: "paragraph", content: [{ type: "text", text: "Line" }] }] },
    ] },
    { type: "tableRow", content: [
      { type: "tableCell", attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null }, content: [{ type: "paragraph", content: [{ type: "text", text: "Punjabi" }] }] },
      { type: "tableCell", attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null }, content: [{ type: "paragraph", content: [{ type: "text", text: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ" }] }] },
    ] },
  ] }] });
  assert.ok(document);
  assert.equal(plainTextFromRich(document), "Language\tLine\nPunjabi\tਸਤ ਸ੍ਰੀ ਅਕਾਲ");
  const html = renderToStaticMarkup(createElement(RichPoem, { document }));
  assert.match(html, /<table><tbody><tr><th>/);
  assert.match(html, /<td><p>ਸਤ ਸ੍ਰੀ ਅਕਾਲ<\/p><\/td>/);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "table", attrs: { style: "position:fixed" }, content: [{ type: "tableRow", content: [] }] }] }), null);
  assert.equal(parseRichDocument({ type: "doc", content: [{ type: "table", content: [{ type: "tableRow", content: [{ type: "tableCell", attrs: { rowspan: 2 }, content: [{ type: "paragraph", content: [] }] }] }] }] }), null);
});
