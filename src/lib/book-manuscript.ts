import JSZip from "jszip";
import { existsSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";

export type ManuscriptEntry = { title: string; content: string; language: string; startOnNewPage: boolean };
export type ManuscriptSection = { title: string; entries: ManuscriptEntry[] };
export type Manuscript = {
  title: string;
  subtitle: string;
  authorName: string;
  dedication: string;
  preface: string;
  acknowledgements: string;
  copyrightNotice: string;
  biography: string;
  trimSize: string;
  sections: ManuscriptSection[];
};

const trimSizes: Record<string, [number, number]> = { "5x8": [360, 576], "5.5x8.5": [396, 612], "6x9": [432, 648], A5: [419.53, 595.28] };
const escapeXml = (value: string) => [...value].filter((character) => {
  const code = character.codePointAt(0) ?? 0;
  return code === 0x9 || code === 0xa || code === 0xd || (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff);
}).join("").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
const safeHtml = (value: string) => escapeXml(value).replaceAll("\r\n", "\n").replaceAll("\r", "\n");
const epubLanguage = (language: string) => language === "hinglish" ? "hi-Latn" : language === "other" ? "und" : /^[a-z]{2,3}(?:-[A-Z]{2})?$/u.test(language) ? language : "und";

export function manuscriptPlainText(book: Manuscript) {
  const parts = [book.title, ...(book.subtitle ? [book.subtitle] : []), `By ${book.authorName}`, book.copyrightNotice.trim() || `© ${new Date().getFullYear()} ${book.authorName}. All rights reserved.`];
  if (book.dedication.trim()) parts.push(`Dedication\n${book.dedication.trim()}`);
  if (book.preface.trim()) parts.push(`Preface\n${book.preface.trim()}`);
  for (const section of book.sections) {
    parts.push(`\n${section.title}`);
    for (const entry of section.entries) parts.push(`\n${entry.title}\n\n${entry.content}`);
  }
  if (book.acknowledgements.trim()) parts.push(`Acknowledgements\n${book.acknowledgements.trim()}`);
  if (book.biography.trim()) parts.push(`\nAbout the author\n${book.biography.trim()}`);
  return `${parts.join("\n\n")}\n`;
}

export function manuscriptMarkdown(book: Manuscript) {
  const parts = [`# ${book.title}`, ...(book.subtitle ? [`## ${book.subtitle}`] : []), `By ${book.authorName}`, book.copyrightNotice.trim() || `© ${new Date().getFullYear()} ${book.authorName}. All rights reserved.`];
  if (book.dedication.trim()) parts.push(`\n> ${book.dedication.trim().replaceAll("\n", "\n> ")}`);
  if (book.preface.trim()) parts.push(`\n# Preface\n\n${book.preface.trim()}`);
  for (const section of book.sections) {
    parts.push(`\n# ${section.title}`);
    for (const entry of section.entries) parts.push(`\n## ${entry.title}\n\n${entry.content}`);
  }
  if (book.acknowledgements.trim()) parts.push(`\n# Acknowledgements\n\n${book.acknowledgements.trim()}`);
  if (book.biography.trim()) parts.push(`\n# About the author\n\n${book.biography.trim()}`);
  return `${parts.join("\n\n")}\n`;
}

/** Build a small standards-shaped reflowable EPUB 3 package from the persisted book snapshot. */
export async function manuscriptEpub(book: Manuscript, identifier: string): Promise<Uint8Array> {
  const entries = book.sections.flatMap((section) => section.entries.map((entry) => ({ section: section.title, entry })));
  if (!entries.length || entries.length > 500) throw new Error("Book must contain between one and 500 writing entries.");
  const zip = new JSZip();
  const copyright = book.copyrightNotice.trim() || `© ${new Date().getFullYear()} ${book.authorName}. All rights reserved.`;
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  zip.file("META-INF/container.xml", `<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  zip.file("OEBPS/titlepage.xhtml", `<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" lang="en"><head><title>${safeHtml(book.title)}</title><link rel="stylesheet" type="text/css" href="print-layout.css"/></head><body><h1 class="title-page">${safeHtml(book.title)}</h1>${book.subtitle ? `<p class="subtitle">${safeHtml(book.subtitle)}</p>` : ""}<p class="author">${safeHtml(book.authorName)}</p>${book.dedication.trim() ? `<blockquote>${safeHtml(book.dedication.trim()).replaceAll("\n", "<br />")}</blockquote>` : ""}<section class="copyright"><p>${safeHtml(copyright).replaceAll("\n", "<br />")}</p></section>${book.biography.trim() ? `<section><h2>About the author</h2><p>${safeHtml(book.biography.trim()).replaceAll("\n", "<br />")}</p></section>` : ""}</body></html>`);
  const hasFrontMatter = Boolean(book.preface.trim() || book.acknowledgements.trim());
  const frontMatter = `${book.preface.trim() ? `<section><h1>Preface</h1><p>${safeHtml(book.preface.trim()).replaceAll("\n", "<br />")}</p></section>` : ""}${book.acknowledgements.trim() ? `<section><h1>Acknowledgements</h1><p>${safeHtml(book.acknowledgements.trim()).replaceAll("\n", "<br />")}</p></section>` : ""}`;
  if (hasFrontMatter) zip.file("OEBPS/frontmatter.xhtml", `<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" lang="en"><head><title>Front matter</title><link rel="stylesheet" type="text/css" href="print-layout.css"/></head><body>${frontMatter}</body></html>`);
  const manifest = entries.map((_, index) => `<item id="chapter-${index + 1}" href="text/chapter-${String(index + 1).padStart(4, "0")}.xhtml" media-type="application/xhtml+xml"/>`).join("");
  const spine = `<itemref idref="titlepage"/>${hasFrontMatter ? '<itemref idref="frontmatter"/>' : ""}${entries.map((_, index) => `<itemref idref="chapter-${index + 1}"/>`).join("")}`;
  const nav = entries.map(({ section, entry }, index) => `<li><a href="text/chapter-${String(index + 1).padStart(4, "0")}.xhtml">${safeHtml(section)} — ${safeHtml(entry.title)}</a></li>`).join("");
  zip.file("OEBPS/nav.xhtml", `<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en"><head><title>Contents</title></head><body><nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${nav}</ol></nav></body></html>`);
  const languages = [...new Set(entries.map(({ entry }) => epubLanguage(entry.language)))];
  zip.file("OEBPS/content.opf", `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="en"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">urn:uuid:${escapeXml(identifier)}</dc:identifier><dc:title>${safeHtml(book.title)}</dc:title><dc:creator>${safeHtml(book.authorName)}</dc:creator>${languages.map((language) => `<dc:language>${escapeXml(language)}</dc:language>`).join("")}<meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/, "Z")}</meta></metadata><manifest><item id="titlepage" href="titlepage.xhtml" media-type="application/xhtml+xml"/>${hasFrontMatter ? '<item id="frontmatter" href="frontmatter.xhtml" media-type="application/xhtml+xml"/>' : ""}<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="print-style" href="print-layout.css" media-type="text/css"/>${manifest}</manifest><spine>${spine}</spine></package>`);
  entries.forEach(({ section, entry }, index) => {
    const lines = safeHtml(entry.content).split("\n").map((line) => line ? `<p>${line}</p>` : '<p class="stanza-space"></p>').join("");
    const rtl = entry.language === "ur" ? " dir=\"rtl\"" : "";
    zip.file(`OEBPS/text/chapter-${String(index + 1).padStart(4, "0")}.xhtml`, `<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" lang="${escapeXml(epubLanguage(entry.language))}"${rtl}><head><title>${safeHtml(entry.title)}</title><link rel="stylesheet" type="text/css" href="../print-layout.css"/></head><body><h1>${safeHtml(section)}</h1><h2>${safeHtml(entry.title)}</h2>${lines}</body></html>`);
  });
  const [width, height] = trimSizes[book.trimSize] ?? trimSizes["6x9"];
  zip.file("OEBPS/print-layout.css", `@page{size:${width}pt ${height}pt;margin:54pt}body{font-family:serif;line-height:1.5}h1,h2{text-align:center;break-after:avoid}.title-page{margin-top:35vh;text-align:center}.subtitle,.author{text-align:center}blockquote{margin-top:20vh;text-align:center}p{white-space:pre-wrap}`);
  // EPUB requires the first mimetype entry to be stored without compression.
  return zip.generateAsync({ type: "uint8array", compression: "STORE" });
}

export async function manuscriptDocx(book: Manuscript): Promise<Uint8Array> {
  const paragraph = (text: string, style = "Normal", pageBreak = false) => `<w:p><w:pPr>${style !== "Normal" ? `<w:pStyle w:val="${style}"/>` : ""}${pageBreak ? "<w:pageBreakBefore/>" : ""}</w:pPr><w:r><w:t xml:space="preserve">${safeHtml(text)}</w:t></w:r></w:p>`;
  const copyright = book.copyrightNotice.trim() || `© ${new Date().getFullYear()} ${book.authorName}. All rights reserved.`;
  const body = [paragraph(book.title, "Title"), ...(book.subtitle ? [paragraph(book.subtitle, "Subtitle")] : []), paragraph(`By ${book.authorName}`), paragraph(copyright, "Normal", true), ...(book.dedication.trim() ? [paragraph(book.dedication.trim(), "Subtitle", true)] : [])];
  if (book.preface.trim()) body.push(paragraph("Preface", "Heading1", true), ...book.preface.trim().split(/\r?\n/u).map((line) => paragraph(line)));
  for (const section of book.sections) {
    body.push(paragraph(section.title, "Heading1", true));
    for (const entry of section.entries) {
      body.push(paragraph(entry.title, "Heading2", entry.startOnNewPage));
      for (const line of entry.content.replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n")) body.push(paragraph(line));
    }
  }
  if (book.acknowledgements.trim()) body.push(paragraph("Acknowledgements", "Heading1", true), ...book.acknowledgements.trim().split(/\r?\n/u).map((line) => paragraph(line)));
  if (book.biography.trim()) body.push(paragraph("About the author", "Heading1", true), ...book.biography.trim().split(/\r?\n/u).map((line) => paragraph(line)));
  const [width, height] = manuscriptTrimDimensions(book.trimSize);
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join("")}<w:sectPr><w:pgSz w:w="${Math.round(width * 20)}" w:h="${Math.round(height * 20)}"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/></w:sectPr></w:body></w:document>`);
  zip.file("word/styles.xml", `<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:sz w:val="24"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="40"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:rPr><w:i/><w:sz w:val="26"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style></w:styles>`);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

function manuscriptFont(text: string, language: string) {
  const name = /\p{Script=Gurmukhi}/u.test(text) || language === "pa" ? "NotoSansGurmukhi-Regular.ttf"
    : /\p{Script=Devanagari}/u.test(text) || ["hi", "mr"].includes(language) ? "NotoSerifDevanagari-Regular.ttf"
      : /\p{Script=Arabic}/u.test(text) || language === "ur" ? "NotoNastaliqUrdu-Regular.ttf" : "";
  const file = name ? path.join(process.cwd(), "assets", "fonts", name) : "";
  return file && existsSync(file) ? file : "Helvetica";
}

/** Author-only print PDF with bounded trim sizes, chapter structure and Unicode font fallback. */
export async function manuscriptPdf(book: Manuscript): Promise<Uint8Array> {
  if (!book.sections.some((section) => section.entries.length)) throw new Error("Book contains no writing.");
  const [width, height] = manuscriptTrimDimensions(book.trimSize);
  const document = new PDFDocument({ size: [width, height], margin: 48, bufferPages: true, info: { Title: book.title, Author: book.authorName, Subject: "Private author manuscript" } });
  const chunks: Buffer[] = [];
  const output = new Promise<Uint8Array>((resolve, reject) => {
    document.on("data", (chunk: Buffer | Uint8Array) => chunks.push(Buffer.from(chunk)));
    document.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
    document.on("error", reject);
  });
  document.fillColor("#262421").font("Helvetica-Bold").fontSize(26).text(book.title, { align: "center" });
  if (book.subtitle) document.moveDown(.4).font("Helvetica").fontSize(15).text(book.subtitle, { align: "center" });
  document.moveDown(1).fontSize(13).text(`By ${book.authorName}`, { align: "center" });
  const copyright = book.copyrightNotice.trim() || `© ${new Date().getFullYear()} ${book.authorName}. All rights reserved.`;
  document.addPage().font("Helvetica").fontSize(10).text(copyright, { align: "center", lineGap: 4 });
  if (book.dedication.trim()) { document.addPage(); document.moveDown(5).font("Helvetica-Oblique").fontSize(14).text(book.dedication.trim(), { align: "center", lineGap: 5 }); }
  if (book.preface.trim()) { document.addPage(); document.font("Helvetica-Bold").fontSize(20).text("Preface", { align: "center" }).moveDown(); document.font("Helvetica").fontSize(11).text(book.preface.trim(), { lineGap: 3 }); }
  for (const section of book.sections) {
    if (!section.entries.length) continue;
    document.addPage(); document.moveDown(2).font("Helvetica-Bold").fontSize(22).text(section.title, { align: "center" });
    for (const entry of section.entries) {
      if (entry.startOnNewPage) document.addPage();
      document.moveDown(.4).font("Helvetica-Bold").fontSize(17).text(entry.title, { align: "center" }).moveDown(.6);
      for (const line of entry.content.replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n")) {
        document.font(manuscriptFont(line, entry.language)).fontSize(12).text(line || " ", { align: entry.language === "ur" ? "right" : "left", lineGap: 4 });
      }
    }
  }
  if (book.acknowledgements.trim()) { document.addPage(); document.font("Helvetica-Bold").fontSize(20).text("Acknowledgements", { align: "center" }).moveDown(); document.font("Helvetica").fontSize(11).text(book.acknowledgements.trim(), { lineGap: 3 }); }
  if (book.biography.trim()) { document.addPage(); document.font("Helvetica-Bold").fontSize(20).text("About the author", { align: "center" }).moveDown(); document.font("Helvetica").fontSize(11).text(book.biography.trim(), { lineGap: 3 }); }
  const range = document.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index += 1) {
    document.switchToPage(index);
    document.font("Helvetica").fontSize(8).fillColor("#806452").text(`${book.authorName} · ${index - range.start + 1}`, 48, height - 32, { width: width - 96, align: "center", lineBreak: false });
  }
  document.end();
  return output;
}

export function manuscriptTrimDimensions(trimSize: string): [number, number] {
  return trimSizes[trimSize] ?? trimSizes["6x9"];
}
