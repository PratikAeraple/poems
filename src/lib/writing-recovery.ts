import { parseRichDocument, type RichDocument } from "@/lib/rich-content";

export type WritingRecovery = { title: string; slug: string; language: string; document: RichDocument; savedAt: number };
const maxBytes = 128_000;

export function parseWritingRecovery(value: unknown, now = Date.now()): WritingRecovery | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  if (typeof item.title !== "string" || item.title.length > 180 || typeof item.slug !== "string" || item.slug.length > 180 || typeof item.language !== "string" || item.language.length > 32 || typeof item.savedAt !== "number" || !Number.isFinite(item.savedAt) || item.savedAt > now + 60_000 || now - item.savedAt > 7 * 24 * 60 * 60_000) return null;
  const document = parseRichDocument(item.document);
  if (!document) return null;
  const encoded = JSON.stringify(document);
  if (new TextEncoder().encode(encoded).byteLength > maxBytes) return null;
  return { title: item.title, slug: item.slug, language: item.language, document, savedAt: item.savedAt };
}

export function serializeWritingRecovery(value: WritingRecovery): string | null {
  const encoded = JSON.stringify(value);
  return new TextEncoder().encode(encoded).byteLength <= maxBytes ? encoded : null;
}
