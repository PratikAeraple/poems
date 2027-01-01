/** Parse a browser-local visitor table column preference without hiding every column. */
export function parseAnalyticsColumnPreference(raw: string | null, columnCount: number) {
  if (!raw || !Number.isInteger(columnCount) || columnCount < 1 || columnCount > 100) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return null;
    const valid = [...new Set(value.filter((item): item is number => Number.isInteger(item) && item >= 0 && item < columnCount))];
    return valid.length ? valid : null;
  } catch {
    return null;
  }
}

/** Keep a locally saved column order bounded to the current server-provided headers. */
export function parseAnalyticsColumnOrder(raw: string | null, columnCount: number) {
  if (!Number.isInteger(columnCount) || columnCount < 1 || columnCount > 100) return [];
  let candidate: unknown;
  try { candidate = raw ? JSON.parse(raw) : null; } catch { candidate = null; }
  const valid = Array.isArray(candidate)
    ? [...new Set(candidate.filter((item): item is number => Number.isInteger(item) && item >= 0 && item < columnCount))]
    : [];
  return [...valid, ...Array.from({ length: columnCount }, (_, index) => index).filter((index) => !valid.includes(index))];
}
