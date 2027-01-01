import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import type { RichDocument, RichNode } from "@/lib/rich-content";

export type PdfPoem = { title: string; author: string; content: string; language: string; document?: RichDocument | null; originalDate?: Date | null };

function fontPath(script: "Gurmukhi" | "Devanagari" | "Arabic") {
  const file = script === "Arabic" ? "NotoNastaliqUrdu-Regular.ttf"
    : script === "Gurmukhi" ? "NotoSansGurmukhi-Regular.ttf"
      : "NotoSerifDevanagari-Regular.ttf";
  const full = path.join(process.cwd(), "assets", "fonts", file);
  return existsSync(full) ? full : "Helvetica";
}

function fontForRun(text: string, language: string) {
  if (/\p{Script=Gurmukhi}/u.test(text) || (language === "pa" && /[^\x00-\x7f]/u.test(text))) return fontPath("Gurmukhi");
  if (/\p{Script=Devanagari}/u.test(text) || (["hi", "mr"].includes(language) && /[^\x00-\x7f]/u.test(text))) return fontPath("Devanagari");
  if (/\p{Script=Arabic}/u.test(text) || (language === "ur" && /[^\x00-\x7f]/u.test(text))) return fontPath("Arabic");
  return "Helvetica";
}

function writeRuns(document: PDFKit.PDFDocument, text: string, language: string, options: PDFKit.Mixins.TextOptions) {
  const runs = text.match(/(?:\p{Script=Gurmukhi}\p{M}*)+|(?:\p{Script=Devanagari}\p{M}*)+|(?:\p{Script=Arabic}\p{M}*)+|(?:[\p{Script=Latin}\p{N}\p{P}\p{S}\p{Z}]\p{M}*)+|./gu) ?? [];
  if (!runs.length) { document.font(fontForRun("", language)).text("", options); return; }
  for (const [index, run] of runs.entries()) document.font(fontForRun(run, language)).text(run, { ...options, continued: index < runs.length - 1 });
}

function blockText(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  if (node.type === "horizontalRule") return "────────────────────────";
  const children = node.content ?? [];
  if (node.type === "bulletList" || node.type === "orderedList") return children.map((item, index) => `${node.type === "bulletList" ? "• " : `${index + 1}. `}${blockText(item)}`).join("\n");
  if (node.type === "table") return children.map((row) => (row.content ?? []).map((cell) => (cell.content ?? []).map(blockText).join(" / ")).join("  |  ")).join("\n");
  return children.map(blockText).join("");
}

/** Author-only PDF with explicit stanza paragraphs and a neutral embedded-font fallback. */
export async function poemPdf(poem: PdfPoem): Promise<Uint8Array> {
  const document = new PDFDocument({ size: "A4", margin: 58, info: { Title: poem.title, Author: poem.author, Subject: "Private author export" } });
  const chunks: Buffer[] = [];
  const output = new Promise<Uint8Array>((resolve, reject) => {
    document.on("data", (chunk: Buffer | Uint8Array) => chunks.push(Buffer.from(chunk)));
    document.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
    document.on("error", reject);
  });
  document.fillColor("#29241f").font("Helvetica-Bold").fontSize(24);
  writeRuns(document, poem.title, poem.language, { align: "center" });
  document.moveDown(0.25).fillColor("#806452").font("Helvetica").fontSize(11).text(`By ${poem.author}`, { align: "center" });
  if (poem.originalDate) document.moveDown(0.25).fontSize(9).text(`Written ${new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "UTC" }).format(poem.originalDate)}`, { align: "center" });
  document.moveDown(1.8);
  document.fillColor("#262421").font("Helvetica").fontSize(12);
  const blocks = poem.document?.content.map((node) => ({ node, text: blockText(node) })) ?? poem.content.split("\n\n").map((text) => ({ node: { type: "paragraph" } as RichNode, text }));
  for (const { node, text } of blocks) {
    if (node.type === "horizontalRule") document.moveDown(0.45);
    const align = node.attrs?.textAlign === "center" || node.attrs?.textAlign === "right" || node.attrs?.textAlign === "justify" ? node.attrs.textAlign : node.attrs?.textDirection === "ltr" ? "left" : node.attrs?.textDirection === "rtl" || poem.language === "ur" ? "right" : "left";
    const spacing = typeof node.attrs?.lineSpacing === "string" && ["1", "1.15", "1.5", "1.85", "2", "2.5", "3"].includes(node.attrs.lineSpacing) ? Number(node.attrs.lineSpacing) : 1.45;
    const indent = Number.isInteger(node.attrs?.indentLevel) ? Math.max(0, Math.min(6, Number(node.attrs?.indentLevel))) * 16 : 0;
    const spacingBeforeValue = node.attrs?.spacingBefore;
    const spacingAfterValue = node.attrs?.spacingAfter;
    const spacingBefore = Number.isInteger(spacingBeforeValue) && [0, 4, 8, 12, 16, 24, 32, 48].includes(Number(spacingBeforeValue)) ? Number(spacingBeforeValue) * 0.75 : 0;
    const spacingAfter = Number.isInteger(spacingAfterValue) && [0, 4, 8, 12, 16, 24, 32, 48].includes(Number(spacingAfterValue)) ? Number(spacingAfterValue) * 0.75 : 0;
    if (spacingBefore) document.y = Math.min(document.page.maxY(), document.y + spacingBefore);
    if (node.type === "heading") document.fontSize(Math.max(12, 24 - Number(node.attrs?.level ?? 2) * 1.5));
    writeRuns(document, text, poem.language, { align, indent, lineGap: Math.max(0, (spacing - 1) * 12), paragraphGap: (node.type === "paragraph" ? 9 : 5) + spacingAfter });
    if (node.type === "heading") document.fontSize(12);
  }
  document.moveDown(1.5).fillColor("#806452").font("Helvetica").fontSize(9).text(`SHA-256 content checksum: ${createHash("sha256").update(poem.content, "utf8").digest("hex")}`);
  document.moveDown(0.5).text(`© ${poem.author}. All rights reserved.`);
  document.end();
  return output;
}
