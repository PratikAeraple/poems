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
