"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { Extension, Node, type Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import Superscript from "@tiptap/extension-superscript";
import Subscript from "@tiptap/extension-subscript";
import TextAlign from "@tiptap/extension-text-align";
import FontFamily from "@tiptap/extension-font-family";
import { TableKit } from "@tiptap/extension-table";
import LinkExtension from "@tiptap/extension-link";
import { legacyTextToRich, parseRichDocument, plainTextFromRich, RichPoem, type RichDocument } from "@/lib/rich-content";
import { normalizeLiteraryLink } from "@/lib/literary-link";
import { formatWritingDuration, writingStats } from "@/lib/writing-stats";
import { findEditorTextRanges, transformTextCase, type EditorTextSegment, type TextCase } from "@/lib/editor-find";
import { parseWritingRecovery, serializeWritingRecovery, type WritingRecovery } from "@/lib/writing-recovery";
import { adjustEditorFontSize, parseEditorFontSize } from "@/lib/editor-font-size";

const fonts = ["Arial", "Times New Roman", "Georgia", "Garamond", "Courier New", "Verdana", "Inter", "Roboto", "Lora", "Merriweather", "Playfair Display", "Cormorant Garamond", "EB Garamond", "Libre Baskerville", "Montserrat", "Poppins", "Dancing Script", "Caveat", "Great Vibes", "Noto Sans Devanagari", "Noto Serif Devanagari", "Noto Sans Gurmukhi", "Noto Serif Gurmukhi", "Noto Nastaliq Urdu"];
const fontSizes = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48, 56, 64, 72, 96];
const lineSpacingValues = ["1", "1.15", "1.5", "1.85", "2", "2.5", "3"];
const paragraphSpacingValues = [0, 4, 8, 12, 16, 24, 32, 48];
const specialCharacters = [{ name: "Em dash", value: "—" }, { name: "En dash", value: "–" }, { name: "Ellipsis", value: "…" }, { name: "Left double quotation mark", value: "“" }, { name: "Right double quotation mark", value: "”" }, { name: "Left single quotation mark", value: "‘" }, { name: "Right single quotation mark", value: "’" }, { name: "Bullet", value: "•" }, { name: "Section sign", value: "§" }, { name: "Copyright symbol", value: "©" }, { name: "Heart", value: "♥" }, { name: "Star", value: "✦" }, { name: "Right arrow", value: "→" }, { name: "Infinity", value: "∞" }, { name: "Trademark symbol", value: "™" }, { name: "Rupee sign", value: "₹" }];
const writingEmoji = [{ name: "Moon", value: "🌙" }, { name: "Love letter", value: "💌" }, { name: "Sparkles", value: "✨" }, { name: "Dove", value: "🕊️" }, { name: "Rose", value: "🌹" }, { name: "Shooting star", value: "💫" }, { name: "White heart", value: "🤍" }, { name: "Book", value: "📖" }];
const textDirections = ["auto", "ltr", "rtl"] as const;
const paintMarks = ["bold", "italic", "underline", "strike", "superscript", "subscript"] as const;
type PaintMark = typeof paintMarks[number];
type FormatSnapshot = { marks: Record<PaintMark, boolean>; fontFamily: string | null; fontSize: string | null; color: string | null; highlightColor: string | null; block: { lineSpacing: string | null; spacingBefore: number; spacingAfter: number; indentLevel: number; textDirection: string; textAlign: string } };
const WritingTypography = Extension.create({
  name: "writingTypography",
  addGlobalAttributes() {
    return [{ types: ["textStyle"], attributes: { fontSize: { default: null, parseHTML: (element: HTMLElement) => { const value = element.style.fontSize; return /^(?:[8-9]|1[0-9]|[2-8][0-9]|9[0-6])px$/.test(value) ? value : null; }, renderHTML: (attributes: Record<string, unknown>) => typeof attributes.fontSize === "string" && /^(?:[8-9]|1[0-9]|[2-8][0-9]|9[0-6])px$/.test(attributes.fontSize) ? { style: `font-size:${attributes.fontSize}` } : {} } } }];
  },
});
const WritingBlockLayout = Extension.create({
  name: "writingBlockLayout",
  addGlobalAttributes() {
    return [{ types: ["paragraph", "heading"], attributes: {
      lineSpacing: { default: null, parseHTML: (element: HTMLElement) => lineSpacingValues.includes(element.style.lineHeight) ? element.style.lineHeight : null, renderHTML: (attributes: Record<string, unknown>) => typeof attributes.lineSpacing === "string" && lineSpacingValues.includes(attributes.lineSpacing) ? { style: `line-height:${attributes.lineSpacing}` } : {} },
      indentLevel: { default: 0, parseHTML: (element: HTMLElement) => { const value = Number.parseInt(element.dataset.indentLevel ?? "0", 10); return Number.isInteger(value) && value >= 0 && value <= 6 ? value : 0; }, renderHTML: (attributes: Record<string, unknown>) => Number.isInteger(attributes.indentLevel) && Number(attributes.indentLevel) > 0 && Number(attributes.indentLevel) <= 6 ? { "data-indent-level": String(attributes.indentLevel), style: `margin-inline-start:${attributes.indentLevel}em` } : {} },
      spacingBefore: { default: 0, parseHTML: (element: HTMLElement) => { const value = Number.parseInt(element.dataset.spacingBefore ?? "0", 10); return paragraphSpacingValues.includes(value) ? value : 0; }, renderHTML: (attributes: Record<string, unknown>) => Number.isInteger(attributes.spacingBefore) && paragraphSpacingValues.includes(Number(attributes.spacingBefore)) && Number(attributes.spacingBefore) > 0 ? { "data-spacing-before": String(attributes.spacingBefore), style: `margin-block-start:${attributes.spacingBefore}px` } : {} },
      spacingAfter: { default: 0, parseHTML: (element: HTMLElement) => { const value = Number.parseInt(element.dataset.spacingAfter ?? "0", 10); return paragraphSpacingValues.includes(value) ? value : 0; }, renderHTML: (attributes: Record<string, unknown>) => Number.isInteger(attributes.spacingAfter) && paragraphSpacingValues.includes(Number(attributes.spacingAfter)) && Number(attributes.spacingAfter) > 0 ? { "data-spacing-after": String(attributes.spacingAfter), style: `margin-block-end:${attributes.spacingAfter}px` } : {} },
      textDirection: { default: "auto", parseHTML: (element: HTMLElement) => textDirections.includes(element.getAttribute("dir") as typeof textDirections[number]) ? element.getAttribute("dir") : "auto", renderHTML: (attributes: Record<string, unknown>) => textDirections.includes(attributes.textDirection as typeof textDirections[number]) && attributes.textDirection !== "auto" ? { dir: String(attributes.textDirection) } : {} },
    } }];
  },
});
const PoemImage = Node.create({
  name: "poemImage",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: "" }, alt: { default: "" }, caption: { default: "" } };
  },
  parseHTML() { return [{ tag: 'figure[data-poem-image="true"]', getAttrs: (element) => ({ src: (element as HTMLElement).querySelector("img")?.getAttribute("src") ?? "", alt: (element as HTMLElement).querySelector("img")?.getAttribute("alt") ?? "", caption: (element as HTMLElement).querySelector("figcaption")?.textContent ?? "" }) }]; },
  renderHTML({ node }) {
    const src = typeof node.attrs.src === "string" && /^\/api\/media\/[a-z0-9]{20,30}$/.test(node.attrs.src) ? node.attrs.src : "";
    const alt = typeof node.attrs.alt === "string" ? node.attrs.alt.slice(0, 300) : "";
    const caption = typeof node.attrs.caption === "string" ? node.attrs.caption.slice(0, 500) : "";
    return ["figure", { "data-poem-image": "true" }, ["img", { src, alt, loading: "lazy" }], ...(caption ? [["figcaption", {}, caption]] : [])];
  },
});

export type WritingMediaChoice = { id: string; name: string; altText: string; caption: string; isPublic: boolean };

function ActiveWritingDuration({ lastEditAt }: { lastEditAt: { current: number } }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden && lastEditAt.current > 0 && Date.now() - lastEditAt.current < 60_000) setSeconds((value) => value + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lastEditAt]);
  return <span>Active writing this session · {formatWritingDuration(seconds)}</span>;
}

export function WritingEditor({ initialText = "", initialDocument, authorName = "Simran", recoveryKey = "new", mediaAssets = [], formId = "poem-writing-form" }: { initialText?: string; initialDocument?: unknown; authorName?: string; recoveryKey?: string; mediaAssets?: WritingMediaChoice[]; formId?: string }) {
  const initial = useMemo(() => parseRichDocument(initialDocument) ?? legacyTextToRich(initialText), [initialDocument, initialText]);
  const initialStats = writingStats(plainTextFromRich(initial));
  const [stats, setStats] = useState(initialStats);
  const [findOpen, setFindOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [selectedMediaId, setSelectedMediaId] = useState("");
  const [fontQuery, setFontQuery] = useState("Georgia");
  const [fontPickerOpen, setFontPickerOpen] = useState(false);
  const [linkHref, setLinkHref] = useState("");
  const [linkMessage, setLinkMessage] = useState("");
  const [previewMode, setPreviewMode] = useState<"off" | "desktop" | "phone">("off");
  const [previewDark, setPreviewDark] = useState(false);
  const [previewTitle, setPreviewTitle] = useState("");
  const [previewLanguage, setPreviewLanguage] = useState("en");
  const [formatSnapshot, setFormatSnapshot] = useState<FormatSnapshot | null>(null);
  const [recovery, setRecovery] = useState<WritingRecovery | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [saveStatus, setSaveStatus] = useState("Ready to write");
  const restoring = useRef(false);
  const lastEditAt = useRef(0);
  const toolbarSelection = useRef<{ from: number; to: number } | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const [findText, setFindText] = useState("");
  const [replacementText, setReplacementText] = useState("");
  const [findMessage, setFindMessage] = useState("");
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [1, 2, 3, 4, 5, 6] } }), LinkExtension.configure({ openOnClick: false, autolink: false, linkOnPaste: false, defaultProtocol: "https", validate: (url) => normalizeLiteraryLink(url) !== null, isAllowedUri: (url) => normalizeLiteraryLink(url) !== null, HTMLAttributes: { target: "_blank", rel: "noopener noreferrer nofollow" } }), PoemImage, Underline, TextStyle, WritingTypography, WritingBlockLayout, Color, Highlight.configure({ multicolor: true }), Superscript, Subscript, FontFamily, TableKit.configure({ table: { resizable: false, renderWrapper: true, cellMinWidth: 72 } }), TextAlign.configure({ types: ["heading", "paragraph"] })],
    content: initial,
    editorProps: { attributes: { class: "writing-studio-content", spellcheck: "true", "aria-label": "Poem writing area" } },
    onUpdate: ({ editor: current }) => {
      const document = current.getJSON() as RichDocument;
      const plain = plainTextFromRich(document);
      const form = current.view.dom.closest("form");
      const contentInput = form?.querySelector<HTMLTextAreaElement>('textarea[name="content"]');
      const jsonInput = form?.querySelector<HTMLInputElement>('input[name="contentJson"]');
      if (contentInput) contentInput.value = plain;
      if (jsonInput) jsonInput.value = JSON.stringify(document);
      lastEditAt.current = Date.now();
      setStats(writingStats(plain));
    },
  });

  useEffect(() => {
    if (!editor) return;
    const rememberCurrentSelection = () => {
      const { from, to } = editor.state.selection;
      toolbarSelection.current = { from, to };
    };
    editor.on("selectionUpdate", rememberCurrentSelection);
    rememberCurrentSelection();
    return () => { editor.off("selectionUpdate", rememberCurrentSelection); };
  }, [editor]);

  useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    const closeOtherMenus = (event: Event) => {
      const opened = event.target;
      if (!(opened instanceof HTMLDetailsElement) || !opened.open) return;
      toolbar.querySelectorAll<HTMLDetailsElement>("details[open]").forEach((menu) => {
        if (menu !== opened && !(menu instanceof HTMLElement && opened instanceof HTMLElement && menu.contains(opened))) menu.open = false;
      });
    };
    const closeMenusOutsideToolbar = (event: PointerEvent) => {
      if (event.target instanceof globalThis.Node && toolbar.contains(event.target)) return;
      toolbar.querySelectorAll<HTMLDetailsElement>("details[open]").forEach((menu) => { menu.open = false; });
    };
    const closeMenusOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const opened = toolbar.querySelectorAll<HTMLDetailsElement>("details[open]");
      if (!opened.length) return;
      opened.forEach((menu) => { menu.open = false; });
      event.preventDefault();
    };
    toolbar.addEventListener("toggle", closeOtherMenus, true);
    document.addEventListener("pointerdown", closeMenusOutsideToolbar);
    document.addEventListener("keydown", closeMenusOnEscape);
    return () => {
      toolbar.removeEventListener("toggle", closeOtherMenus, true);
      document.removeEventListener("pointerdown", closeMenusOutsideToolbar);
      document.removeEventListener("keydown", closeMenusOnEscape);
    };
  }, [editor]);
  const closeOtherToolbarMenus = (event: MouseEvent<HTMLElement>) => {
    const selected = event.currentTarget.closest("details");
    toolbarRef.current?.querySelectorAll<HTMLDetailsElement>("details[open]").forEach((menu) => {
      if (menu !== selected && !(selected instanceof HTMLElement && menu.contains(selected))) menu.open = false;
    });
  };

  const storageKey = `poems:writing:${recoveryKey}`;
  useEffect(() => {
    if (!editor) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const form = editor.view.dom.closest("form");
    const restoreCandidate = () => {
      try {
        const raw = sessionStorage.getItem(storageKey);
        if (raw && new TextEncoder().encode(raw).byteLength <= 128_000) setRecovery(parseWritingRecovery(JSON.parse(raw)));
      } catch { setRecovery(null); }
    };
    const saveSoon = () => {
      if (restoring.current) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const candidate = parseWritingRecovery({
          title: form?.querySelector<HTMLInputElement>('input[name="title"]')?.value ?? "",
          slug: form?.querySelector<HTMLInputElement>('input[name="slug"]')?.value ?? "",
          language: form?.querySelector<HTMLSelectElement>('select[name="language"]')?.value ?? "en",
          document: editor.getJSON(), savedAt: Date.now(),
        });
        if (!candidate) return;
        const serialized = serializeWritingRecovery(candidate);
        if (!serialized) return;
        try { sessionStorage.setItem(storageKey, serialized); } catch { /* Recovery is optional when browser storage is unavailable. */ }
      }, 700);
    };
    editor.on("update", saveSoon);
    form?.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input[name="title"], input[name="slug"], select[name="language"]').forEach((input) => {
      input.addEventListener("input", saveSoon);
      input.addEventListener("change", saveSoon);
    });
    restoreCandidate();
    return () => {
      if (timer) clearTimeout(timer);
      editor.off("update", saveSoon);
      form?.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input[name="title"], input[name="slug"], select[name="language"]').forEach((input) => {
        input.removeEventListener("input", saveSoon);
        input.removeEventListener("change", saveSoon);
      });
    };
  }, [editor, storageKey]);

  useEffect(() => {
    const form = editor?.view.dom.closest<HTMLFormElement>("form");
    if (!form) return;
    const announceSubmission = (event: SubmitEvent) => {
      const submitter = event.submitter;
      setSaveStatus(submitter instanceof HTMLButtonElement && submitter.value === "publish" ? "Publishing…" : submitter instanceof HTMLButtonElement && submitter.value === "schedule" ? "Scheduling…" : "Saving draft…");
    };
    form.addEventListener("submit", announceSubmission);
    return () => form.removeEventListener("submit", announceSubmission);
  }, [editor]);

  useEffect(() => {
    if (recoveryKey !== "new") return;
    const form = editor?.view.dom.closest("form");
    const title = form?.querySelector<HTMLInputElement>('input[name="title"]');
    const slug = form?.querySelector<HTMLInputElement>('input[name="slug"]');
    if (!title || !slug) return;
    let previousAutomatic = "";
    const updateSlug = () => {
      const generated = title.value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120).replace(/-$/g, "");
      if (generated && (!slug.value || slug.value === previousAutomatic)) {
        slug.value = generated;
        previousAutomatic = generated;
        slug.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    title.addEventListener("input", updateSlug);
    return () => title.removeEventListener("input", updateSlug);
  }, [editor, recoveryKey]);

  useEffect(() => {
    const syncFocusMode = () => { if (!document.fullscreenElement) setFocusMode(false); };
    document.addEventListener("fullscreenchange", syncFocusMode);
    return () => document.removeEventListener("fullscreenchange", syncFocusMode);
  }, []);

  const toggle = (action: (() => void) | undefined) => { if (action) { action(); editor?.view.focus(); } };
  const rememberToolbarSelection = () => { if (editor) toolbarSelection.current = { from: editor.state.selection.from, to: editor.state.selection.to }; };
  const selectedEditorChain = () => {
    if (!editor) return null;
    const selection = toolbarSelection.current;
    const chain = editor.chain().focus();
    return selection && selection.to <= editor.state.doc.content.size ? chain.setTextSelection(selection) : chain;
  };
  const applyLiteraryLink = () => {
    const href = normalizeLiteraryLink(linkHref);
    if (!href) { setLinkMessage("Use an HTTPS address or an internal /poems/slug link."); return; }
    const chain = selectedEditorChain();
    if (!chain) return;
    chain.setLink({ href }).run();
    setLinkHref(href);
    setLinkMessage("Link applied to the selected writing.");
  };
  const removeLiteraryLink = () => { const chain = selectedEditorChain(); if (chain) { chain.unsetLink().run(); setLinkMessage("Link removed from the selection."); } };
  const copyFormatting = () => {
    if (!editor) return;
    const textStyle = editor.getAttributes("textStyle") as { fontFamily?: string | null; fontSize?: string | null; color?: string | null };
    const blockType = editor.isActive("heading") ? "heading" : "paragraph";
    const block = editor.getAttributes(blockType) as Partial<FormatSnapshot["block"]>;
    setFormatSnapshot({ marks: Object.fromEntries(paintMarks.map((mark) => [mark, editor.isActive(mark)])) as Record<PaintMark, boolean>, fontFamily: textStyle.fontFamily ?? null, fontSize: textStyle.fontSize ?? null, color: textStyle.color ?? null, highlightColor: editor.isActive("highlight") ? (editor.getAttributes("highlight").color as string | undefined) ?? "#f5d76e" : null, block: { lineSpacing: block.lineSpacing ?? null, spacingBefore: block.spacingBefore ?? 0, spacingAfter: block.spacingAfter ?? 0, indentLevel: block.indentLevel ?? 0, textDirection: block.textDirection ?? "auto", textAlign: block.textAlign ?? "left" } });
  };
  const applyFormatting = () => {
    if (!editor || !formatSnapshot) return;
    const chain = editor.chain().focus();
    for (const mark of paintMarks) {
      if (formatSnapshot.marks[mark]) chain.setMark(mark);
      else chain.unsetMark(mark);
    }
    chain.setMark("textStyle", { fontFamily: formatSnapshot.fontFamily, fontSize: formatSnapshot.fontSize, color: formatSnapshot.color });
    if (formatSnapshot.highlightColor) chain.setHighlight({ color: formatSnapshot.highlightColor }); else chain.unsetHighlight();
    chain.setTextAlign(formatSnapshot.block.textAlign as "left" | "center" | "right" | "justify");
    chain.updateAttributes("paragraph", formatSnapshot.block).updateAttributes("heading", formatSnapshot.block).run();
  };
  if (!editor) return <div className="field"><label htmlFor="content">Writing</label><textarea id="content" name="content" defaultValue={initialText} required maxLength={60_000} dir="auto" /></div>;
  const outline: Array<{ title: string; level: number; position: number }> = [];
  editor.state.doc.descendants((node, position) => {
    if (node.type.name === "heading") outline.push({ title: node.textContent.slice(0, 100) || "Untitled heading", level: Number(node.attrs.level), position });
  });
  let activeTableRows = 0;
  let activeTableColumns = 0;
  for (let depth = editor.state.selection.$from.depth; depth >= 0; depth--) {
    const node = editor.state.selection.$from.node(depth);
    if (node.type.name === "table") { activeTableRows = node.childCount; activeTableColumns = node.firstChild?.childCount ?? 0; break; }
  }
  const matchingRanges = (current: Editor, query: string) => {
    const segments: EditorTextSegment[] = [];
    current.state.doc.descendants((node, position) => { if (node.isText && node.text) segments.push({ text: node.text, position }); });
    return findEditorTextRanges(segments, query);
  };
  const findNext = () => {
    const ranges = matchingRanges(editor, findText);
    if (!ranges.length) { setFindMessage(findText ? "No exact matches in this document." : "Enter text to find."); return; }
    const selectionStart = editor.state.selection.to;
    const next = ranges.find((range) => range.from >= selectionStart) ?? ranges[0];
    editor.chain().focus().setTextSelection(next).scrollIntoView().run();
    setFindMessage(`${ranges.length} ${ranges.length === 1 ? "match" : "matches"} · selected one.`);
  };
  const replaceCurrent = () => {
    const ranges = matchingRanges(editor, findText);
    if (!ranges.length) { setFindMessage(findText ? "No exact matches in this document." : "Enter text to find."); return; }
    const selection = editor.state.selection;
    const current = ranges.find((range) => range.from === selection.from && range.to === selection.to) ?? ranges[0];
    editor.chain().focus().insertContentAt(current, replacementText).run();
    setFindMessage("Replaced one match.");
  };
  const replaceAll = () => {
    const ranges = matchingRanges(editor, findText);
    if (!ranges.length) { setFindMessage(findText ? "No exact matches in this document." : "Enter text to find."); return; }
    editor.chain().command(({ tr }) => {
      for (const range of [...ranges].reverse()) tr.insertText(replacementText, range.from, range.to);
      return true;
    }).run();
    setFindMessage(`Replaced ${ranges.length} ${ranges.length === 1 ? "match" : "matches"}.`);
  };
  const transformSelection = (mode: TextCase) => {
    const selection = editor.state.selection;
    if (selection.empty) return;
    const segments: Array<{ from: number; to: number; text: string }> = [];
    editor.state.doc.descendants((node, position) => {
      if (!node.isText || !node.text) return;
      const from = Math.max(position, selection.from);
      const to = Math.min(position + node.text.length, selection.to);
      if (to > from) segments.push({ from, to, text: transformTextCase(node.text.slice(from - position, to - position), mode) });
    });
    editor.chain().command(({ tr }) => {
      for (const segment of segments.reverse()) tr.insertText(segment.text, segment.from, segment.to);
      return true;
    }).run();
  };

  const restoreLocalWriting = () => {
    if (!recovery) return;
    restoring.current = true;
    editor.commands.setContent(recovery.document);
    const form = editor.view.dom.closest("form");
    const title = form?.querySelector<HTMLInputElement>('input[name="title"]');
    const slug = form?.querySelector<HTMLInputElement>('input[name="slug"]');
    const language = form?.querySelector<HTMLSelectElement>('select[name="language"]');
    if (title) title.value = recovery.title;
    if (slug) slug.value = recovery.slug;
    if (language) language.value = recovery.language;
    try { sessionStorage.removeItem(storageKey); } catch { /* No-op. */ }
    setRecovery(null);
    restoring.current = false;
  };

  const toolSymbols: Record<string, string> = { Bold: "B", Italic: "I", Underline: "U", Strike: "S̶", Superscript: "x²", Subscript: "x₂", "Align left": "≡", Centre: "≡", "Align right": "≡", Justify: "☷", Undo: "↶", Redo: "↷", "Decrease font size": "A−", "Increase font size": "A+", "Reset font size": "A", "Indent less": "⇤", "Indent more": "⇥", Quote: "❞", Bullets: "•", "Numbered list": "1.", Highlight: "▰" };
  const button = (label: string, active: boolean, action: () => void, shortcut?: string) => { const symbol = toolSymbols[label] ?? label; return <button className={`writing-tool${active ? " is-active" : ""}`} type="button" title={`${label}${shortcut ? ` (${shortcut})` : ""}`} aria-label={`${symbol} ${label}`} aria-pressed={active} onMouseDown={(event) => event.preventDefault()} onClick={() => toggle(action)}><span aria-hidden="true">{symbol}</span></button>; };
  return <div className={`field writing-studio${focusMode ? " is-focus-mode" : ""}`}><label id="writing-label" className="sr-only">Writing</label>
    <div className="writing-actionbar"><Link className="writing-back" href="/admin/poems" aria-label="Back to poems">← <span>Back</span></Link><span className="writing-save-state" role="status" aria-live="polite">{recovery ? "Recovery available" : saveStatus}</span><span className="writing-action-spacer" /><a className="button secondary writing-action writing-action-preview" href="#writing-preview-controls">Preview</a><button className="button secondary writing-action writing-action-focus" type="button" aria-pressed={focusMode} onClick={() => { const next = !focusMode; setFocusMode(next); if (next && document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen().catch(() => undefined); else if (!next && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); }}>{focusMode ? "Exit focus" : "Focus mode"}</button><button className="button secondary writing-action writing-action-draft" type="submit" form={formId} name="intent" value="draft">Save draft</button><button className="button writing-action writing-action-publish" type="submit" form={formId} name="intent" value="publish">Publish</button></div>
    {recovery ? <section className="writing-recovery" role="group" aria-label="Local writing recovery"><div><strong>Unsubmitted writing is available in this tab.</strong><span>Saved locally in this browser tab {new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(recovery.savedAt))}. It has not been sent to the server.</span></div><button className="button secondary" type="button" onClick={restoreLocalWriting}>Restore writing</button><button className="text-link" type="button" onClick={() => { try { sessionStorage.removeItem(storageKey); } catch { /* No-op. */ } setRecovery(null); }}>Discard recovery</button></section> : <p className="writing-recovery-hint">Unsubmitted writing is recovered from this browser tab for up to seven days.</p>}
    <button className="writing-mobile-toolbar-toggle" type="button" aria-controls="writing-toolbar" aria-expanded={mobileToolsOpen} onClick={() => setMobileToolsOpen((open) => !open)}>{mobileToolsOpen ? "Close formatting tools" : "Formatting tools"}<span aria-hidden="true">{mobileToolsOpen ? "−" : "+"}</span></button>
    <div ref={toolbarRef} id="writing-toolbar" className={`writing-toolbar${mobileToolsOpen ? " is-open" : ""}`} role="toolbar" aria-label="Writing format">
      <div className="writing-tools-group" aria-label="Text style">
        <div className="writing-font-picker-wrap"><input className="writing-font-picker" aria-label="Search fonts" role="combobox" aria-expanded={fontPickerOpen} aria-controls="writing-font-options" autoComplete="off" value={fontQuery} onFocus={() => { rememberToolbarSelection(); setFontPickerOpen(true); }} onMouseDown={rememberToolbarSelection} onChange={(event) => { setFontQuery(event.target.value); setFontPickerOpen(true); }} onKeyDown={(event) => { if (event.key === "Escape") setFontPickerOpen(false); if (event.key === "Enter" && fonts.includes(fontQuery)) { event.preventDefault(); selectedEditorChain()?.setFontFamily(fontQuery).run(); setFontPickerOpen(false); } }} /><button className="writing-font-picker-caret" type="button" aria-label="Show font choices" aria-expanded={fontPickerOpen} onMouseDown={(event) => event.preventDefault()} onClick={() => setFontPickerOpen((open) => !open)}>⌄</button>{fontPickerOpen ? <div className="writing-font-picker-menu" id="writing-font-options" role="listbox" aria-label="Available fonts">{fonts.filter((font) => font.toLowerCase().includes(fontQuery.toLowerCase())).map((font) => <button type="button" role="option" aria-selected={font === (editor.getAttributes("textStyle").fontFamily ?? "Georgia")} key={font} style={{ fontFamily: `${font}, Georgia, serif` }} onMouseDown={(event) => { event.preventDefault(); rememberToolbarSelection(); }} onClick={() => { selectedEditorChain()?.setFontFamily(font).run(); setFontQuery(font); setFontPickerOpen(false); }}>{font}</button>)}{!fonts.some((font) => font.toLowerCase().includes(fontQuery.toLowerCase())) ? <p>No matching fonts.</p> : null}</div> : null}</div>
        <select aria-label="Paragraph style" value={[1, 2, 3, 4, 5, 6].find((level) => editor.isActive("heading", { level }))?.toString() ?? "p"} onFocus={rememberToolbarSelection} onMouseDown={rememberToolbarSelection} onChange={(event) => { const chain = selectedEditorChain(); if (chain) (event.target.value === "p" ? chain.setParagraph() : chain.toggleHeading({ level: Number(event.target.value) as 1 | 2 | 3 | 4 | 5 | 6 })).run(); }}><option value="p">Paragraph</option>{[1, 2, 3, 4, 5, 6].map((level) => <option key={level} value={String(level)}>{level === 1 ? "Title · H1" : `Heading ${level}`}</option>)}</select>
        <select aria-label="Font size preset" value={editor.getAttributes("textStyle").fontSize ?? ""} onFocus={rememberToolbarSelection} onMouseDown={rememberToolbarSelection} onChange={(event) => { const chain = selectedEditorChain(); if (!chain) return; if (event.target.value) chain.setMark("textStyle", { fontSize: event.target.value }).run(); else chain.setMark("textStyle", { fontSize: null }).removeEmptyTextStyle().run(); }}><option value="">Default size</option>{fontSizes.map((size) => <option key={size} value={`${size}px`}>{size} px</option>)}</select>
        <label className="writing-font-size-control">Custom size
          <input aria-label="Custom font size" type="number" inputMode="numeric" min={8} max={96} step={1} value={parseEditorFontSize(editor.getAttributes("textStyle").fontSize) ?? 19} onFocus={rememberToolbarSelection} onMouseDown={rememberToolbarSelection} onChange={(event) => { const size = Number(event.target.value); if (!Number.isInteger(size) || size < 8 || size > 96) return; const chain = selectedEditorChain(); chain?.setMark("textStyle", { fontSize: `${size}px` }).run(); }} />
        </label>
        {button("Decrease font size", false, () => { const size = adjustEditorFontSize(editor.getAttributes("textStyle").fontSize, -1); selectedEditorChain()?.setMark("textStyle", { fontSize: `${size}px` }).run(); })}
        {button("Increase font size", false, () => { const size = adjustEditorFontSize(editor.getAttributes("textStyle").fontSize, 1); selectedEditorChain()?.setMark("textStyle", { fontSize: `${size}px` }).run(); })}
        {button("Reset font size", false, () => { selectedEditorChain()?.setMark("textStyle", { fontSize: null }).removeEmptyTextStyle().run(); })}
      </div>
      <details className="writing-advanced-tools"><summary>Format · Insert · More</summary><div className="writing-advanced-body"><button className="writing-advanced-close" type="button" onMouseDown={(event) => event.preventDefault()} onClick={(event) => { const menu = event.currentTarget.closest("details"); if (menu instanceof HTMLDetailsElement) menu.open = false; }}>Close advanced formatting</button>
      <div className="writing-tools-group" aria-label="Formatting">
        {button("Copy formatting", false, copyFormatting)}
        <button className="writing-tool" type="button" title="Apply format" aria-label="Apply format" disabled={!formatSnapshot} onMouseDown={(event) => event.preventDefault()} onClick={applyFormatting}>Apply format</button>
        {button("Bold", editor.isActive("bold"), () => selectedEditorChain()?.toggleBold().run(), "Ctrl/⌘ B")}
        {button("Italic", editor.isActive("italic"), () => selectedEditorChain()?.toggleItalic().run(), "Ctrl/⌘ I")}
        {button("Underline", editor.isActive("underline"), () => selectedEditorChain()?.toggleUnderline().run(), "Ctrl/⌘ U")}
        {button("Strike", editor.isActive("strike"), () => selectedEditorChain()?.toggleStrike().run())}
        {button("Superscript", editor.isActive("superscript"), () => selectedEditorChain()?.toggleSuperscript().run())}
        {button("Subscript", editor.isActive("subscript"), () => selectedEditorChain()?.toggleSubscript().run())}
        {button("Highlight", editor.isActive("highlight"), () => editor.chain().focus().toggleHighlight().run())}
        <label className="writing-color" title="Text colour">Text colour<input aria-label="Text colour" type="color" value={editor.getAttributes("textStyle").color ?? "#262421"} onChange={(event) => editor.chain().focus().setColor(event.target.value).run()} /></label>
        <label className="writing-color" title="Highlight colour">Highlight colour<input aria-label="Highlight colour" type="color" value={editor.getAttributes("highlight").color ?? "#f5d76e"} onChange={(event) => editor.chain().focus().setHighlight({ color: event.target.value }).run()} /></label>
      </div>
      <div className="writing-tools-group" aria-label="Alignment and lists">
        {button("Align left", editor.isActive({ textAlign: "left" }), () => editor.chain().focus().setTextAlign("left").run())}
        {button("Centre", editor.isActive({ textAlign: "center" }), () => editor.chain().focus().setTextAlign("center").run())}
        {button("Align right", editor.isActive({ textAlign: "right" }), () => editor.chain().focus().setTextAlign("right").run())}
        {button("Justify", editor.isActive({ textAlign: "justify" }), () => editor.chain().focus().setTextAlign("justify").run())}
        <select aria-label="Line spacing" value={String(editor.getAttributes(editor.isActive("heading") ? "heading" : "paragraph").lineSpacing ?? "1.85")} onFocus={rememberToolbarSelection} onMouseDown={rememberToolbarSelection} onChange={(event) => selectedEditorChain()?.updateAttributes("paragraph", { lineSpacing: event.target.value }).updateAttributes("heading", { lineSpacing: event.target.value }).run()}><option value="1.85">Poetry default · 1.85</option><option value="1">Single spacing</option><option value="1.15">1.15 spacing</option><option value="1.5">1.5 spacing</option><option value="2">Double spacing</option><option value="2.5">2.5 spacing</option><option value="3">Triple spacing</option></select>
        <select aria-label="Paragraph spacing before" value={String(editor.getAttributes(editor.isActive("heading") ? "heading" : "paragraph").spacingBefore ?? 0)} onFocus={rememberToolbarSelection} onMouseDown={rememberToolbarSelection} onChange={(event) => { const spacingBefore = Number(event.target.value); selectedEditorChain()?.updateAttributes("paragraph", { spacingBefore }).updateAttributes("heading", { spacingBefore }).run(); }}><option value="0">No space before</option>{paragraphSpacingValues.slice(1).map((value) => <option key={value} value={value}>{value}px before</option>)}</select>
        <select aria-label="Paragraph spacing after" value={String(editor.getAttributes(editor.isActive("heading") ? "heading" : "paragraph").spacingAfter ?? 0)} onFocus={rememberToolbarSelection} onMouseDown={rememberToolbarSelection} onChange={(event) => { const spacingAfter = Number(event.target.value); selectedEditorChain()?.updateAttributes("paragraph", { spacingAfter }).updateAttributes("heading", { spacingAfter }).run(); }}><option value="0">No space after</option>{paragraphSpacingValues.slice(1).map((value) => <option key={value} value={value}>{value}px after</option>)}</select>
        <select aria-label="Writing direction" value={String(editor.getAttributes(editor.isActive("heading") ? "heading" : "paragraph").textDirection ?? "auto")} onFocus={rememberToolbarSelection} onMouseDown={rememberToolbarSelection} onChange={(event) => { const textDirection = event.target.value as typeof textDirections[number]; selectedEditorChain()?.updateAttributes("paragraph", { textDirection }).updateAttributes("heading", { textDirection }).run(); }}><option value="auto">Automatic direction</option><option value="ltr">Left to right</option><option value="rtl">Right to left</option></select>
        {button("Indent less", false, () => { const type = editor.isActive("heading") ? "heading" : "paragraph"; const level = Number(editor.getAttributes(type).indentLevel ?? 0); editor.chain().focus().updateAttributes(type, { indentLevel: Math.max(0, level - 1) }).run(); })}
        {button("Indent more", false, () => { const type = editor.isActive("heading") ? "heading" : "paragraph"; const level = Number(editor.getAttributes(type).indentLevel ?? 0); editor.chain().focus().updateAttributes(type, { indentLevel: Math.min(6, level + 1) }).run(); })}
        {button("Quote", editor.isActive("blockquote"), () => editor.chain().focus().toggleBlockquote().run())}
        {button("Bullets", editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run())}
        {button("Numbered list", editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run())}
      </div>
      <div className="writing-tools-group" aria-label="Editing">
        {button("Undo", false, () => editor.chain().focus().undo().run(), "Ctrl/⌘ Z")}
        {button("Redo", false, () => editor.chain().focus().redo().run(), "Ctrl/⌘ Shift Z")}
        {button("Clear formatting", false, () => editor.chain().focus().unsetAllMarks().clearNodes().run())}
        {button("Uppercase", false, () => transformSelection("upper"))}
        {button("Lowercase", false, () => transformSelection("lower"))}
        {button("Title case selection", false, () => transformSelection("title"))}
        <button className="writing-tool" type="button" aria-expanded={findOpen} onClick={() => { setFindOpen((open) => !open); setMobileToolsOpen(false); }}>Find and replace</button>
      </div>
      <div className="writing-tools-group" aria-label="Insert">
        <button className="writing-tool" type="button" title="Insert a two-column table with a header row" aria-label="Insert table" onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run()}>Insert table</button>
      </div>
      <div className="writing-tools-group" aria-label="Table tools" hidden={!activeTableRows}>
        <button className="writing-tool" type="button" disabled={!activeTableRows || activeTableRows >= 30} onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().addRowAfter().run()}>Add table row</button>
        <button className="writing-tool" type="button" disabled={!activeTableColumns || activeTableColumns >= 8} onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().addColumnAfter().run()}>Add table column</button>
        <button className="writing-tool" type="button" disabled={!activeTableRows} onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().toggleHeaderRow().run()}>Toggle header row</button>
        <select aria-label="Table cell alignment" disabled={!activeTableRows} onFocus={rememberToolbarSelection} onMouseDown={rememberToolbarSelection} defaultValue="left" onChange={(event) => selectedEditorChain()?.setCellAttribute("align", event.target.value).run()}><option value="left">Cell align · left</option><option value="center">Cell align · centre</option><option value="right">Cell align · right</option></select>
        <button className="writing-tool" type="button" disabled={!editor.isActive("table")} onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().deleteTable().run()}>Delete table</button>
      </div>
      <details className="writing-tools-group writing-insert-menu writing-link-menu"><summary onClick={closeOtherToolbarMenus}>Link</summary><div role="group" aria-label="Apply literary link"><label>HTTPS or /poems/slug<input aria-label="Link URL" type="url" inputMode="url" maxLength={2048} value={linkHref} onFocus={rememberToolbarSelection} onMouseDown={rememberToolbarSelection} onChange={(event) => setLinkHref(event.target.value)} placeholder="https://… or /poems/slug" /></label><button className="writing-tool" type="button" onMouseDown={(event) => event.preventDefault()} onClick={applyLiteraryLink}>Apply link</button><button className="writing-tool" type="button" onMouseDown={(event) => event.preventDefault()} onClick={removeLiteraryLink}>Remove link</button><p role="status" aria-live="polite">{linkMessage || "Select text, then apply an HTTPS or internal poem link."}</p></div></details>
      <details className="writing-tools-group writing-insert-menu"><summary onClick={closeOtherToolbarMenus}>Special characters</summary><div role="group" aria-label="Insert special character">{specialCharacters.map((item) => <button className="writing-tool writing-symbol" type="button" key={item.name} aria-label={`Insert ${item.name}`} title={item.name} onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().insertContent(item.value).run()}>{item.value}</button>)}</div></details>
      <details className="writing-tools-group writing-insert-menu"><summary onClick={closeOtherToolbarMenus}>Emoji</summary><div role="group" aria-label="Insert writing emoji">{writingEmoji.map((item) => <button className="writing-tool writing-symbol" type="button" key={item.name} aria-label={`Insert ${item.name} emoji`} title={`Insert ${item.name}`} onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().insertContent(item.value).run()}>{item.value}</button>)}</div></details>
      {mediaAssets.length ? <div className="writing-tools-group writing-media-group" aria-label="Insert image"><label className="sr-only" htmlFor="writing-media-choice">Image from media library</label><select id="writing-media-choice" aria-label="Image from media library" value={selectedMediaId} onChange={(event) => setSelectedMediaId(event.target.value)}><option value="">Choose a media image</option>{mediaAssets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}{asset.isPublic ? " · public" : " · private"}</option>)}</select><button className="writing-tool" type="button" disabled={!selectedMediaId} onClick={() => { const asset = mediaAssets.find((item) => item.id === selectedMediaId); if (!asset) return; editor.chain().focus().insertContent({ type: "poemImage", attrs: { src: `/api/media/${asset.id}`, alt: asset.altText, caption: asset.caption } }).run(); }}>Insert image</button></div> : null}
      </div></details>
    </div>
    {findOpen ? <section className="writing-find-panel" aria-label="Find and replace in writing"><label>Find exact text<input aria-label="Find in writing" value={findText} maxLength={500} onChange={(event) => { setFindText(event.target.value); setFindMessage(""); }} /></label><label>Replace with<input aria-label="Replace writing text" value={replacementText} maxLength={500} onChange={(event) => setReplacementText(event.target.value)} /></label><div><button className="button secondary" type="button" onClick={findNext}>Find next</button><button className="button secondary" type="button" onClick={replaceCurrent}>Replace</button><button className="button secondary" type="button" onClick={replaceAll}>Replace all</button><button className="text-link" type="button" onClick={() => setFindOpen(false)}>Close</button></div><p aria-live="polite">{findMessage || "Searches exact text within each formatted text run."}</p></section> : null}
    <input type="hidden" name="contentJson" value={JSON.stringify(editor.getJSON())} readOnly />
    <textarea id="content" name="content" defaultValue={plainTextFromRich(initial)} maxLength={60_000} dir="auto" tabIndex={-1} aria-hidden="true" className="writing-plain-value" />
    <div id="writing-content" aria-labelledby="writing-label"><EditorContent editor={editor} /></div>
    <div className="writing-preview-controls" id="writing-preview-controls"><strong>Publishing preview</strong><div><button className="button secondary" type="button" aria-pressed={previewMode === "desktop"} onClick={() => { const form = editor.view.dom.closest("form"); setPreviewTitle(form?.querySelector<HTMLInputElement>('input[name="title"]')?.value || "Untitled writing"); setPreviewLanguage(form?.querySelector<HTMLSelectElement>('select[name="language"]')?.value || "en"); setPreviewMode(previewMode === "desktop" ? "off" : "desktop"); }}>Desktop</button><button className="button secondary" type="button" aria-pressed={previewMode === "phone"} onClick={() => { const form = editor.view.dom.closest("form"); setPreviewTitle(form?.querySelector<HTMLInputElement>('input[name="title"]')?.value || "Untitled writing"); setPreviewLanguage(form?.querySelector<HTMLSelectElement>('select[name="language"]')?.value || "en"); setPreviewMode(previewMode === "phone" ? "off" : "phone"); }}>Phone</button><button className="button secondary" type="button" aria-pressed={previewDark} onClick={() => setPreviewDark((dark) => !dark)}>{previewDark ? "Light preview" : "Dark preview"}</button></div></div>
    {previewMode !== "off" ? <section className={`writing-preview-frame${previewMode === "phone" ? " is-phone" : ""}${previewDark ? " is-dark" : ""}`} aria-label={`${previewMode} publishing preview`}><article className="writing-preview-page"><p className="eyebrow">{previewMode === "phone" ? "Phone preview" : "Desktop preview"}</p><h2>{previewTitle}</h2><p className="poem-meta">By {authorName}</p><div className="poem-text" lang={previewLanguage}><RichPoem document={editor.getJSON() as RichDocument} /></div><p className="legal-note">© {authorName}. All rights reserved.</p></article></section> : null}
    <details className="writing-outline"><summary>Document outline{outline.length ? ` · ${outline.length}` : ""}</summary>{outline.length ? <ol>{outline.map((item, index) => <li key={`${item.position}:${index}`} style={{ marginInlineStart: `${Math.max(0, item.level - 1) * 12}px` }}><button type="button" onClick={() => editor.chain().focus().setTextSelection(item.position + 1).scrollIntoView().run()}>{item.title}</button></li>)}</ol> : <p>Add a heading to create an outline.</p>}</details>
    <div className="writing-status"><span>{stats.words} words</span><span>{stats.characters} characters</span><span>{stats.stanzas} {stats.stanzas === 1 ? "stanza" : "stanzas"}</span><span>{stats.readingMinutes ? `About ${stats.readingMinutes} min reading` : "No reading time yet"}</span><ActiveWritingDuration lastEditAt={lastEditAt} /><span>Active time pauses when this tab is hidden or unchanged for 60 seconds.</span><span>Formatting is stored as structured text; original poems remain readable.</span></div>
  </div>;
}
