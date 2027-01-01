export type EditorTextSegment = { text: string; position: number };
export type EditorTextRange = { from: number; to: number };
export type TextCase = "upper" | "lower" | "title";

export function transformTextCase(value: string, mode: TextCase): string {
  if (mode === "upper") return value.toLocaleUpperCase();
  if (mode === "lower") return value.toLocaleLowerCase();
  return value.toLocaleLowerCase().replace(/(^|[\s([{“"'’-])([\p{L}\p{N}])/gu, (_match, prefix: string, initial: string) => `${prefix}${initial.toLocaleUpperCase()}`);
}

/** Find exact text within editor text nodes and return ProseMirror document positions. */
export function findEditorTextRanges(segments: EditorTextSegment[], query: string): EditorTextRange[] {
  if (!query || query.length > 500) return [];
  const matches: EditorTextRange[] = [];
  for (const segment of segments) {
    let offset = 0;
    while (matches.length < 5_000) {
      const index = segment.text.indexOf(query, offset);
      if (index < 0) break;
      matches.push({ from: segment.position + index, to: segment.position + index + query.length });
      offset = index + Math.max(1, query.length);
    }
    if (matches.length >= 5_000) break;
  }
  return matches;
}
