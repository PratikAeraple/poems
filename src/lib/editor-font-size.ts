const MIN_FONT_SIZE = 8;
const MAX_FONT_SIZE = 96;
const DEFAULT_FONT_SIZE = 19;

export function parseEditorFontSize(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /^(\d{1,2})px$/.exec(value);
  if (!match) return null;
  const size = Number(match[1]);
  return Number.isInteger(size) && size >= MIN_FONT_SIZE && size <= MAX_FONT_SIZE ? size : null;
}

export function clampEditorFontSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_FONT_SIZE;
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(value)));
}

export function adjustEditorFontSize(value: string | null | undefined, delta: number): number {
  return clampEditorFontSize((parseEditorFontSize(value) ?? DEFAULT_FONT_SIZE) + delta);
}
