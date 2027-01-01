export type CardTemplate = { id: string; name: string; paper: string; ink: string; accent: string; font: string; mark: string };
export const CARD_TEMPLATES: CardTemplate[] = [
  { id: "ivory", name: "Ivory paper", paper: "#f8f5ef", ink: "#262421", accent: "#806452", font: "Georgia", mark: "paper" },
  { id: "midnight", name: "Midnight poetry", paper: "#151515", ink: "#f0ebe3", accent: "#bca17d", font: "Georgia", mark: "night" },
  { id: "letter", name: "Vintage letter", paper: "#eee4d3", ink: "#493b32", accent: "#8a504d", font: "'Times New Roman'", mark: "letter" },
  { id: "white", name: "Minimal white", paper: "#ffffff", ink: "#242424", accent: "#666666", font: "Arial", mark: "minimal" },
  { id: "burgundy", name: "Soft burgundy", paper: "#733d46", ink: "#fff7f0", accent: "#f0d9c9", font: "Georgia", mark: "burgundy" },
  { id: "beige", name: "Warm beige", paper: "#e8dfd1", ink: "#332b25", accent: "#806452", font: "'Times New Roman'", mark: "beige" },
  { id: "gold", name: "Black and gold", paper: "#191816", ink: "#f3eee4", accent: "#c5a96e", font: "Georgia", mark: "gold" },
  { id: "script", name: "Handwritten", paper: "#f6f2e9", ink: "#392f2a", accent: "#9d6d5d", font: "cursive", mark: "script" },
  { id: "floral", name: "Floral rose", paper: "#f5e8e5", ink: "#3c3031", accent: "#955a62", font: "Georgia", mark: "floral" },
  { id: "mono", name: "Monochrome", paper: "#ececec", ink: "#151515", accent: "#555555", font: "'Courier New'", mark: "mono" },
];
export const CARD_FONTS = ["Georgia", "Arial", "'Times New Roman'", "'Courier New'", "'Noto Serif Devanagari'", "'Noto Serif Gurmukhi'", "'Noto Nastaliq Urdu'", "cursive"];
export function parseCustomCardTemplates(value: unknown): CardTemplate[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 30).filter((item): item is CardTemplate => {
    if (!item || typeof item !== "object") return false;
    const record = item as Record<string, unknown>;
    return typeof record.id === "string" && /^custom-[a-z0-9-]{6,48}$/.test(record.id)
      && typeof record.name === "string" && record.name.trim().length > 0 && record.name.length <= 40
      && [record.paper, record.ink, record.accent].every((color) => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color))
      && typeof record.font === "string" && CARD_FONTS.includes(record.font)
      && typeof record.mark === "string" && CARD_TEMPLATES.some((template) => template.mark === record.mark);
  });
}
