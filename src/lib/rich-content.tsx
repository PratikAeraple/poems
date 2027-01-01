import type { ReactNode } from "react";
import Image from "next/image";
import { normalizeLiteraryLink } from "@/lib/literary-link";

type Mark = { type: string; attrs?: Record<string, unknown> };
export type RichNode = { type: string; text?: string; attrs?: Record<string, unknown>; marks?: Mark[]; content?: RichNode[] };
export type RichDocument = { type: "doc"; content: RichNode[] };

const blockTypes = new Set(["paragraph", "heading", "blockquote", "bulletList", "orderedList", "listItem", "horizontalRule", "poemImage", "table", "tableRow", "tableCell", "tableHeader"]);
const marks = new Set(["bold", "italic", "underline", "strike", "superscript", "subscript", "textStyle", "highlight", "link"]);
const safeFont = /^[A-Za-z0-9 ,'-]{1,80}$/;
const safeColor = /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]{1,24})$/;
const safeFontSize = /^(?:[8-9]|1[0-9]|[2-8][0-9]|9[0-6])px$/;
const safeLineSpacing = new Set(["1", "1.15", "1.5", "1.85", "2", "2.5", "3"]);
const safeParagraphSpacing = new Set([0, 4, 8, 12, 16, 24, 32, 48]);

function validMark(value: unknown): value is Mark {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const mark = value as Mark;
  if (!marks.has(mark.type)) return false;
  const attrs = mark.attrs ?? {};
  if (!attrs || typeof attrs !== "object" || Array.isArray(attrs)) return false;
  if (mark.type === "textStyle") return Object.entries(attrs).every(([key, entry]) => key === "color" ? entry === null || typeof entry === "string" && safeColor.test(entry) : key === "fontFamily" ? entry === null || typeof entry === "string" && safeFont.test(entry) : key === "fontSize" ? entry === null || typeof entry === "string" && safeFontSize.test(entry) : false);
  if (mark.type === "highlight") return attrs.color === undefined || attrs.color === null || typeof attrs.color === "string" && safeColor.test(attrs.color);
  if (mark.type === "link") return Object.keys(attrs).every((key) => ["href", "target", "rel", "class", "title"].includes(key)) && normalizeLiteraryLink(attrs.href) !== null && (attrs.target === undefined || attrs.target === null || attrs.target === "_blank") && (attrs.rel === undefined || attrs.rel === null || attrs.rel === "noopener noreferrer nofollow") && (attrs.class === undefined || attrs.class === null) && (attrs.title === undefined || attrs.title === null || typeof attrs.title === "string" && attrs.title.length <= 200);
  return Object.keys(attrs).length === 0;
}

export function parseRichDocument(value: unknown): RichDocument | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const root = value as Record<string, unknown>;
  if (root.type !== "doc" || !Array.isArray(root.content) || root.content.length > 5000) return null;
  let textSize = 0;
  const validate = (nodeValue: unknown, depth: number): nodeValue is RichNode => {
    if (depth > 16 || !nodeValue || typeof nodeValue !== "object" || Array.isArray(nodeValue)) return false;
    const node = nodeValue as RichNode;
    if (node.type === "text") {
      if (typeof node.text !== "string") return false;
      textSize += node.text.length;
      return textSize <= 60_000 && (!node.marks || node.marks.every(validMark));
    }
    if (node.type === "hardBreak" || node.type === "horizontalRule") return !node.content;
    if (node.type === "poemImage") return Object.keys(node.attrs ?? {}).every((key) => ["src", "alt", "caption"].includes(key)) && typeof node.attrs?.src === "string" && /^\/api\/media\/[a-z0-9]{20,30}$/.test(node.attrs.src) && typeof node.attrs.alt === "string" && node.attrs.alt.length <= 300 && typeof node.attrs.caption === "string" && node.attrs.caption.length <= 500 && !node.content;
    if (!blockTypes.has(node.type) || (node.content && (!Array.isArray(node.content) || !node.content.every((child) => validate(child, depth + 1))))) return false;
    const attrs = node.attrs ?? {};
    if (!attrs || typeof attrs !== "object" || Array.isArray(attrs)) return false;
    if (node.type === "table") {
      const rows = node.content ?? [];
      const columnCount = (row: RichNode) => (row.content ?? []).reduce((sum, cell) => sum + (Number.isInteger(cell.attrs?.colspan) ? Number(cell.attrs?.colspan) : 1), 0);
      return !Object.keys(attrs).length && rows.length > 0 && rows.length <= 30 && rows.every((row) => row.type === "tableRow" && Boolean(row.content?.length) && row.content!.length <= 8 && columnCount(row) === columnCount(rows[0]) && columnCount(row) <= 8);
    }
    if (node.type === "tableRow") return !Object.keys(attrs).length && Boolean(node.content?.length) && node.content!.length <= 8 && node.content!.every((cell) => cell.type === "tableCell" || cell.type === "tableHeader");
    if (node.type === "tableCell" || node.type === "tableHeader") {
      const colspan = attrs.colspan ?? 1;
      const rowspan = attrs.rowspan ?? 1;
      const colwidth = attrs.colwidth;
      return Object.keys(attrs).every((key) => ["colspan", "rowspan", "colwidth", "align"].includes(key))
        && Number.isInteger(colspan) && Number(colspan) >= 1 && Number(colspan) <= 8
        && Number.isInteger(rowspan) && Number(rowspan) === 1
        && (colwidth === null || colwidth === undefined || Array.isArray(colwidth) && colwidth.length <= 8 && colwidth.every((width) => Number.isInteger(width) && Number(width) >= 24 && Number(width) <= 1200))
        && (attrs.align === null || attrs.align === undefined || ["left", "right", "center"].includes(String(attrs.align)))
        && Boolean(node.content?.length) && node.content!.every((child) => ["paragraph", "heading"].includes(child.type));
    }
    if (node.type === "poemImage") return true;
    if (Object.keys(attrs).some((key) => !["level", "textAlign", "start", "lineSpacing", "indentLevel", "spacingBefore", "spacingAfter", "textDirection"].includes(key))) return false;
    if (attrs.textAlign !== undefined && attrs.textAlign !== null && !["left", "right", "center", "justify"].includes(String(attrs.textAlign))) return false;
    if (attrs.lineSpacing !== undefined && attrs.lineSpacing !== null && (typeof attrs.lineSpacing !== "string" || !safeLineSpacing.has(attrs.lineSpacing))) return false;
    if (attrs.indentLevel !== undefined && (!Number.isInteger(attrs.indentLevel) || Number(attrs.indentLevel) < 0 || Number(attrs.indentLevel) > 6)) return false;
    if (attrs.spacingBefore !== undefined && (!Number.isInteger(attrs.spacingBefore) || !safeParagraphSpacing.has(Number(attrs.spacingBefore)))) return false;
    if (attrs.spacingAfter !== undefined && (!Number.isInteger(attrs.spacingAfter) || !safeParagraphSpacing.has(Number(attrs.spacingAfter)))) return false;
    if (attrs.textDirection !== undefined && !["auto", "ltr", "rtl"].includes(String(attrs.textDirection))) return false;
    if (node.type === "heading" && ![1, 2, 3, 4, 5, 6].includes(Number(node.attrs?.level))) return false;
    if (node.type === "orderedList" && node.attrs?.start !== undefined && (!Number.isInteger(node.attrs.start) || Number(node.attrs.start) < 1 || Number(node.attrs.start) > 100_000)) return false;
    return true;
  };
  if (!root.content.every((node) => validate(node, 0))) return null;
  return root as unknown as RichDocument;
}

export function plainTextFromRich(document: RichDocument): string {
  const inlineText = (node: RichNode): string => node.type === "text" ? node.text ?? "" : node.type === "hardBreak" ? "\n" : (node.content ?? []).map(inlineText).join("");
  return document.content.map((node) => {
    if (node.type === "poemImage") return node.attrs?.caption ? `[Image: ${node.attrs.caption}]` : "[Image]";
    if (node.type === "horizontalRule") return "---";
    if (node.type === "table") return (node.content ?? []).map((row) => (row.content ?? []).map((cell) => (cell.content ?? []).map(inlineText).join(" / ")).join("\t")).join("\n");
    if (node.type === "bulletList" || node.type === "orderedList") return (node.content ?? []).map((item, index) => `${node.type === "bulletList" ? "• " : `${index + 1}. `}${(item.content ?? []).map(inlineText).join("")}`).join("\n");
    if (node.type === "blockquote") return (node.content ?? []).map(inlineText).join("\n");
    return inlineText(node);
  }).join("\n\n");
}

export function richMediaIds(document: RichDocument): string[] {
  const ids = new Set<string>();
  const visit = (node: RichNode) => {
    if (node.type === "poemImage" && typeof node.attrs?.src === "string") {
      const match = /^\/api\/media\/([a-z0-9]{20,30})$/.exec(node.attrs.src);
      if (match) ids.add(match[1]);
    }
    node.content?.forEach(visit);
  };
  document.content.forEach(visit);
  return [...ids];
}

export function legacyTextToRich(text: string): RichDocument {
  return { type: "doc", content: text.split("\n\n").map((stanza) => ({ type: "paragraph", content: stanza.split("\n").flatMap((line, index) => index ? [{ type: "hardBreak" }, ...(line ? [{ type: "text", text: line }] : [])] : line ? [{ type: "text", text: line }] : []) })) };
}

function renderNode(node: RichNode, key: string): ReactNode {
  if (node.type === "text") {
    let output: ReactNode = node.text;
    for (const [index, mark] of (node.marks ?? []).entries()) {
      const attrs = mark.attrs ?? {};
      if (mark.type === "bold") output = <strong key={`${key}-b${index}`}>{output}</strong>;
      else if (mark.type === "italic") output = <em key={`${key}-i${index}`}>{output}</em>;
      else if (mark.type === "underline") output = <u key={`${key}-u${index}`}>{output}</u>;
      else if (mark.type === "strike") output = <s key={`${key}-s${index}`}>{output}</s>;
      else if (mark.type === "superscript") output = <sup key={`${key}-sup${index}`}>{output}</sup>;
      else if (mark.type === "subscript") output = <sub key={`${key}-sub${index}`}>{output}</sub>;
      else if (mark.type === "link") { const href = normalizeLiteraryLink(attrs.href); if (href) output = <a key={`${key}-link${index}`} href={href} target="_blank" rel="noopener noreferrer nofollow" title={typeof attrs.title === "string" ? attrs.title : undefined}>{output}</a>; }
      else if (mark.type === "textStyle" || mark.type === "highlight") output = <span key={`${key}-style${index}`} style={{ color: typeof attrs.color === "string" && safeColor.test(attrs.color) ? attrs.color : undefined, fontFamily: typeof attrs.fontFamily === "string" && safeFont.test(attrs.fontFamily) ? attrs.fontFamily : undefined, fontSize: typeof attrs.fontSize === "string" && safeFontSize.test(attrs.fontSize) ? attrs.fontSize : undefined, backgroundColor: mark.type === "highlight" && typeof attrs.color === "string" && safeColor.test(attrs.color) ? attrs.color : undefined }}>{output}</span>;
    }
    return output;
  }
  const children = (node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`));
  const attrs = node.attrs ?? {};
  switch (node.type) {
    case "poemImage": {
      const src = typeof attrs.src === "string" && /^\/api\/media\/[a-z0-9]{20,30}$/.test(attrs.src) ? attrs.src : null;
      if (!src) return null;
      return <figure className="poem-inline-image" key={key}><Image src={src} alt={typeof attrs.alt === "string" ? attrs.alt : ""} width={1200} height={800} unoptimized />{typeof attrs.caption === "string" && attrs.caption ? <figcaption>{attrs.caption}</figcaption> : null}</figure>;
    }
    case "paragraph": return <p key={key} style={{ textAlign: typeof attrs.textAlign === "string" ? attrs.textAlign as "left" | "right" | "center" | "justify" : undefined, lineHeight: typeof attrs.lineSpacing === "string" && safeLineSpacing.has(attrs.lineSpacing) ? attrs.lineSpacing : undefined, marginInlineStart: Number.isInteger(attrs.indentLevel) && Number(attrs.indentLevel) > 0 && Number(attrs.indentLevel) <= 6 ? `${attrs.indentLevel}em` : undefined, marginBlockStart: safeParagraphSpacing.has(Number(attrs.spacingBefore)) && Number(attrs.spacingBefore) > 0 ? `${attrs.spacingBefore}px` : undefined, marginBlockEnd: safeParagraphSpacing.has(Number(attrs.spacingAfter)) && Number(attrs.spacingAfter) > 0 ? `${attrs.spacingAfter}px` : undefined }} dir={attrs.textDirection === "rtl" || attrs.textDirection === "ltr" ? attrs.textDirection : undefined}>{children}</p>;
    case "heading": { const level = Number(attrs.level); const style = { textAlign: typeof attrs.textAlign === "string" ? attrs.textAlign as "left" | "right" | "center" | "justify" : undefined, lineHeight: typeof attrs.lineSpacing === "string" && safeLineSpacing.has(attrs.lineSpacing) ? attrs.lineSpacing : undefined, marginInlineStart: Number.isInteger(attrs.indentLevel) && Number(attrs.indentLevel) > 0 && Number(attrs.indentLevel) <= 6 ? `${attrs.indentLevel}em` : undefined, marginBlockStart: safeParagraphSpacing.has(Number(attrs.spacingBefore)) && Number(attrs.spacingBefore) > 0 ? `${attrs.spacingBefore}px` : undefined, marginBlockEnd: safeParagraphSpacing.has(Number(attrs.spacingAfter)) && Number(attrs.spacingAfter) > 0 ? `${attrs.spacingAfter}px` : undefined }; const direction = attrs.textDirection === "rtl" || attrs.textDirection === "ltr" ? attrs.textDirection : undefined; if (level === 1) return <h1 key={key} style={style} dir={direction}>{children}</h1>; if (level === 2) return <h2 key={key} style={style} dir={direction}>{children}</h2>; if (level === 3) return <h3 key={key} style={style} dir={direction}>{children}</h3>; if (level === 4) return <h4 key={key} style={style} dir={direction}>{children}</h4>; if (level === 5) return <h5 key={key} style={style} dir={direction}>{children}</h5>; return <h6 key={key} style={style} dir={direction}>{children}</h6>; }
    case "blockquote": return <blockquote key={key}>{children}</blockquote>;
    case "bulletList": return <ul key={key}>{children}</ul>;
    case "orderedList": return <ol key={key} start={typeof node.attrs?.start === "number" ? node.attrs.start : 1}>{children}</ol>;
    case "listItem": return <li key={key}>{children}</li>;
    case "hardBreak": return <br key={key} />;
    case "horizontalRule": return <hr key={key} />;
    case "table": return <div className="rich-table-wrap" key={key}><table><tbody>{children}</tbody></table></div>;
    case "tableRow": return <tr key={key}>{children}</tr>;
    case "tableCell":
    case "tableHeader": {
      const Cell = node.type === "tableHeader" ? "th" : "td";
      const colspan = Number.isInteger(attrs.colspan) && Number(attrs.colspan) > 1 && Number(attrs.colspan) <= 8 ? Number(attrs.colspan) : undefined;
      const rowspan = Number.isInteger(attrs.rowspan) && Number(attrs.rowspan) > 1 && Number(attrs.rowspan) <= 30 ? Number(attrs.rowspan) : undefined;
      const align = attrs.align === "left" || attrs.align === "center" || attrs.align === "right" ? attrs.align : undefined;
      return <Cell key={key} colSpan={colspan} rowSpan={rowspan} style={{ textAlign: align }}>{children}</Cell>;
    }
    default: return null;
  }
}

export function RichPoem({ document }: { document: RichDocument }) {
  return <>{document.content.map((node, index) => renderNode(node, `poem-${index}`))}</>;
}
