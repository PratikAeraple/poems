import { createHash } from "node:crypto";
import type { RichDocument, RichNode } from "@/lib/rich-content";

export type DocxPoem = { title: string; author: string; content: string; language: string; document?: RichDocument | null; originalDate?: Date | null; publishedAt?: Date | null };

function xmlText(value: string) {
  let valid = "";
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (code === 0x9 || code === 0xa || code === 0xd || (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff)) valid += character;
  }
  return valid.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function run(text: string, defaultFont: string, marks: RichNode["marks"] = []) {
  const textStyle = marks?.find((mark) => mark.type === "textStyle")?.attrs ?? {};
  const font = typeof textStyle.fontFamily === "string" ? textStyle.fontFamily : defaultFont;
  const size = typeof textStyle.fontSize === "string" ? Number.parseInt(textStyle.fontSize, 10) : 16;
  const safeSize = Number.isInteger(size) && size >= 8 && size <= 96 ? Math.round(size * 1.5) : 24;
  const color = typeof textStyle.color === "string" && /^#[0-9a-f]{6}$/i.test(textStyle.color) ? textStyle.color.slice(1) : null;
  const highlight = marks?.find((mark) => mark.type === "highlight")?.attrs?.color;
  const fill = typeof highlight === "string" && /^#[0-9a-f]{6}$/i.test(highlight) ? highlight.slice(1) : null;
  const props = [
    `<w:rFonts w:ascii=\"${xmlText(font)}\" w:hAnsi=\"${xmlText(font)}\" w:eastAsia=\"${xmlText(font)}\" w:cs=\"Noto Nastaliq Urdu\"/>`,
    ...(marks?.some((mark) => mark.type === "bold") ? ["<w:b/><w:bCs/>"] : []),
    ...(marks?.some((mark) => mark.type === "italic") ? ["<w:i/><w:iCs/>"] : []),
    ...(marks?.some((mark) => mark.type === "underline") ? ["<w:u w:val=\"single\"/>"] : []),
    ...(marks?.some((mark) => mark.type === "strike") ? ["<w:strike/>"] : []),
    ...(marks?.some((mark) => mark.type === "superscript") ? ["<w:vertAlign w:val=\"superscript\"/>"] : []),
    ...(marks?.some((mark) => mark.type === "subscript") ? ["<w:vertAlign w:val=\"subscript\"/>"] : []),
    ...(color ? [`<w:color w:val=\"${color}\"/>`] : []),
    ...(fill ? [`<w:highlight w:val=\"yellow\"/><w:shd w:fill=\"${fill}\"/>`] : []),
    `<w:sz w:val=\"${safeSize}\"/><w:szCs w:val=\"${safeSize}\"/>`,
  ].join("");
  if (!text) return `<w:r><w:rPr>${props}</w:rPr><w:t xml:space=\"preserve\"></w:t></w:r>`;
  return `<w:r><w:rPr>${props}</w:rPr><w:t xml:space=\"preserve\">${xmlText(text)}</w:t></w:r>`;
}

function inlineRuns(nodes: RichNode[], font: string): string {
  return nodes.map((node) => node.type === "text" ? run(node.text ?? "", font, node.marks) : node.type === "hardBreak" ? "<w:r><w:br/></w:r>" : node.type === "image" ? "" : inlineRuns(node.content ?? [], font)).join("");
}

function richParagraph(node: RichNode, font: string, language: string, prefix = "") {
  const attrs = node.attrs ?? {};
  const paragraphStyle = node.type === "heading" ? `<w:pStyle w:val=\"Heading${Number(attrs.level)}\"/>` : "";
  const alignment = typeof attrs.textAlign === "string" ? ({ left: "left", right: "right", center: "center", justify: "both" } as Record<string, string>)[attrs.textAlign] : null;
  const spacingBefore = Number.isInteger(attrs.spacingBefore) && [0, 4, 8, 12, 16, 24, 32, 48].includes(Number(attrs.spacingBefore)) ? Number(attrs.spacingBefore) * 15 : 0;
  const spacingAfter = Number.isInteger(attrs.spacingAfter) && [0, 4, 8, 12, 16, 24, 32, 48].includes(Number(attrs.spacingAfter)) ? Number(attrs.spacingAfter) * 15 : 0;
  const lineSpacing = typeof attrs.lineSpacing === "string" && ["1", "1.15", "1.5", "1.85", "2", "2.5", "3"].includes(attrs.lineSpacing) ? ` w:line=\"${Math.round(Number(attrs.lineSpacing) * 240)}\" w:lineRule=\"auto\"` : "";
  const spacing = spacingBefore || spacingAfter || lineSpacing ? `<w:spacing${spacingBefore ? ` w:before=\"${spacingBefore}\"` : ""}${spacingAfter ? ` w:after=\"${spacingAfter}\"` : ""}${lineSpacing}/>` : "";
  const indent = Number.isInteger(attrs.indentLevel) && Number(attrs.indentLevel) > 0 && Number(attrs.indentLevel) <= 6 ? `<w:ind w:left=\"${Number(attrs.indentLevel) * 360}\"/>` : "";
  const rtl = attrs.textDirection === "ltr" ? "" : attrs.textDirection === "rtl" || language === "ur" ? "<w:bidi/>" : "";
  return `<w:p><w:pPr>${paragraphStyle}${alignment ? `<w:jc w:val=\"${alignment}\"/>` : ""}${spacing}${indent}${rtl}</w:pPr>${prefix ? run(prefix, font) : ""}${inlineRuns(node.content ?? [], font)}</w:p>`;
}

function richTable(node: RichNode, font: string, language: string) {
  const rows = (node.content ?? []).slice(0, 30);
  const columns = Math.max(1, Math.min(8, ...rows.map((row) => (row.content ?? []).reduce((sum, cell) => sum + (Number.isInteger(cell.attrs?.colspan) ? Number(cell.attrs?.colspan) : 1), 0))));
  const cellWidth = Math.floor(9360 / columns);
  const border = "<w:top w:val=\"single\" w:sz=\"4\" w:color=\"D8D1C5\"/><w:left w:val=\"single\" w:sz=\"4\" w:color=\"D8D1C5\"/><w:bottom w:val=\"single\" w:sz=\"4\" w:color=\"D8D1C5\"/><w:right w:val=\"single\" w:sz=\"4\" w:color=\"D8D1C5\"/>";
  const body = rows.map((row) => `<w:tr>${(row.content ?? []).slice(0, columns).map((cell) => {
    const colspan = Number.isInteger(cell.attrs?.colspan) ? Math.max(1, Math.min(columns, Number(cell.attrs?.colspan))) : 1;
    const shading = cell.type === "tableHeader" ? "<w:shd w:fill=\"F1ECE4\"/>" : "";
    const paragraphs = (cell.content ?? []).map((paragraph) => richParagraph(paragraph, font, language)).join("") || "<w:p/>";
    return `<w:tc><w:tcPr><w:tcW w:w=\"${cellWidth * colspan}\" w:type=\"dxa\"/>${colspan > 1 ? `<w:gridSpan w:val=\"${colspan}\"/>` : ""}${shading}</w:tcPr>${paragraphs}</w:tc>`;
  }).join("")}</w:tr>`).join("");
  return `<w:tbl><w:tblPr><w:tblW w:w=\"0\" w:type=\"auto\"/><w:tblBorders>${border}</w:tblBorders></w:tblPr><w:tblGrid>${Array.from({ length: columns }, () => `<w:gridCol w:w=\"${cellWidth}\"/>`).join("")}</w:tblGrid>${body}</w:tbl>`;
}

function richBody(document: RichDocument, font: string, language: string) {
  const output: string[] = [];
  for (const node of document.content) {
    if (["paragraph", "heading", "blockquote"].includes(node.type)) output.push(richParagraph(node, font, language));
    else if (node.type === "table") output.push(richTable(node, font, language));
    else if (node.type === "horizontalRule") output.push(`<w:p><w:pPr><w:pBdr><w:bottom w:val=\"single\" w:sz=\"4\" w:space=\"1\" w:color=\"BCA17D\"/></w:pBdr></w:pPr></w:p>`);
    else if (node.type === "bulletList" || node.type === "orderedList") (node.content ?? []).forEach((item, index) => output.push(richParagraph(item, font, language, node.type === "bulletList" ? "• " : `${index + 1}. `)));
    else output.push(richParagraph({ type: "paragraph", content: [node] }, font, language));
  }
  return output.join("");
}

/** Small, valid Word Open XML package with explicit per-line paragraphs to preserve stanza spacing. */
export async function poemDocx(poem: DocxPoem): Promise<Uint8Array> {
  const font = poem.language === "ur" ? "Noto Nastaliq Urdu" : ["hi", "mr"].includes(poem.language) ? "Noto Serif Devanagari" : poem.language === "pa" ? "Noto Serif Gurmukhi" : "Georgia";
  const paragraphs = [
    `<w:p><w:pPr><w:pStyle w:val=\"Title\"/><w:jc w:val=\"center\"/></w:pPr>${run(poem.title, "Georgia")}</w:p>`,
    `<w:p><w:pPr><w:jc w:val=\"center\"/></w:pPr>${run(`By ${poem.author}`, "Georgia")}</w:p>`,
    ...(poem.originalDate ? [`<w:p>${run(`Written ${new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "UTC" }).format(poem.originalDate)}`, "Georgia")}</w:p>`] : []),
    ...(poem.document ? [richBody(poem.document, font, poem.language)] : poem.content.split("\n").map((line) => `<w:p><w:pPr>${poem.language === "ur" ? "<w:bidi/><w:jc w:val=\"right\"/>" : ""}<w:spacing w:after=\"100\"/></w:pPr>${run(line, font)}</w:p>`)),
    `<w:p>${run(`SHA-256 content checksum: ${createHash("sha256").update(poem.content, "utf8").digest("hex")}`, "Georgia")}</w:p>`,
    `<w:p><w:pPr><w:spacing w:before=\"480\"/></w:pPr>${run(`© ${poem.author}. All rights reserved.`, "Georgia")}</w:p>`,
  ].join("");
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/><Override PartName=\"/word/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml\"/><Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/></Types>`);
  zip.file("_rels/.rels", `<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/><Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties\" Target=\"docProps/core.xml\"/></Relationships>`);
  zip.file("word/document.xml", `<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body>${paragraphs}<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/><w:pgMar w:top=\"1440\" w:right=\"1440\" w:bottom=\"1440\" w:left=\"1440\" w:header=\"720\" w:footer=\"720\" w:gutter=\"0\"/></w:sectPr></w:body></w:document>`);
  zip.file("word/styles.xml", `<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><w:styles xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:style w:type=\"paragraph\" w:default=\"1\" w:styleId=\"Normal\"><w:name w:val=\"Normal\"/><w:rPr><w:sz w:val=\"24\"/></w:rPr></w:style><w:style w:type=\"paragraph\" w:styleId=\"Title\"><w:name w:val=\"Title\"/><w:basedOn w:val=\"Normal\"/><w:rPr><w:b/><w:sz w:val=\"36\"/></w:rPr></w:style></w:styles>`);
  zip.file("docProps/core.xml", `<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><cp:coreProperties xmlns:cp=\"http://schemas.openxmlformats.org/package/2006/metadata/core-properties\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\"><dc:title>${xmlText(poem.title)}</dc:title><dc:creator>${xmlText(poem.author)}</dc:creator></cp:coreProperties>`);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
}
