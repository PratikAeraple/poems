export type SavedPoem = { slug: string; title: string; savedAt: string };
export const SAVED_POEMS_KEY = "words-by-simran:saved-poems:v1";
const MAX_SAVED = 200;

export function parseSavedPoems(value: unknown): SavedPoem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const saved: SavedPoem[] = [];
  for (const candidate of value.slice(0, 1000)) {
    if (!candidate || typeof candidate !== "object") continue;
    const item = candidate as Record<string, unknown>;
    if (typeof item.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug) || typeof item.title !== "string" || item.title.length < 1 || item.title.length > 200 || typeof item.savedAt !== "string" || !Number.isFinite(Date.parse(item.savedAt)) || seen.has(item.slug)) continue;
    seen.add(item.slug);
    saved.push({ slug: item.slug, title: item.title, savedAt: new Date(item.savedAt).toISOString() });
    if (saved.length >= MAX_SAVED) break;
  }
  return saved;
}

export function toggleSavedPoem(items: SavedPoem[], poem: Pick<SavedPoem, "slug" | "title">, now = new Date()): SavedPoem[] {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(poem.slug) || !poem.title || poem.title.length > 200) return items;
  if (items.some((item) => item.slug === poem.slug)) return items.filter((item) => item.slug !== poem.slug);
  return [{ slug: poem.slug, title: poem.title, savedAt: now.toISOString() }, ...items].slice(0, MAX_SAVED);
}
