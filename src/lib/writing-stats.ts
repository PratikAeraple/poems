export type WritingStats = { words: number; characters: number; paragraphs: number; stanzas: number; readingMinutes: number };

export function writingStats(value: string): WritingStats {
  const text = value.replace(/\r\n?/g, "\n");
  const trimmed = text.trim();
  const words = trimmed ? (trimmed.match(/[\p{L}\p{M}\p{N}]+(?:[’'][\p{L}\p{M}\p{N}]+)*/gu) ?? []).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n+/u).filter((line) => line.trim()).length : 0;
  const stanzas = trimmed ? trimmed.split(/\n\s*\n/u).filter((stanza) => stanza.trim()).length : 0;
  return { words, characters: Array.from(text).length, paragraphs, stanzas, readingMinutes: words ? Math.max(1, Math.ceil(words / 180)) : 0 };
}
