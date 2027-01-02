import { z } from "zod";
import { db } from "@/lib/db";

const palette = z.object({
  paper: z.string().regex(/^#[0-9a-f]{6}$/i), surface: z.string().regex(/^#[0-9a-f]{6}$/i),
  ink: z.string().regex(/^#[0-9a-f]{6}$/i), muted: z.string().regex(/^#[0-9a-f]{6}$/i),
  line: z.string().regex(/^#[0-9a-f]{6}$/i), accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  accentSoft: z.string().regex(/^#[0-9a-f]{6}$/i),
});
export const appearanceSchema = z.object({
  light: palette,
  dark: palette,
  readingWidth: z.coerce.number().int().min(560).max(1100),
  siteWidth: z.coerce.number().int().min(900).max(1600),
  readingFont: z.enum(["Georgia", "Lora", "Merriweather", "Cormorant Garamond", "EB Garamond", "Libre Baskerville", "Playfair Display", "system-serif"]),
  headingFont: z.enum(["Georgia", "Lora", "Cormorant Garamond", "EB Garamond", "Libre Baskerville", "Playfair Display"]).default("Cormorant Garamond"),
  readingLineHeight: z.coerce.number().min(1.5).max(2.4).default(1.85),
  bodyFont: z.enum(["system", "Inter", "Roboto", "Montserrat", "Poppins", "Arial", "Verdana"]),
  defaultTheme: z.enum(["system", "light", "dark"]),
  homepageLayout: z.enum(["editorial", "collections-first", "recent-first"]).default("editorial"),
});
export type SiteAppearance = z.infer<typeof appearanceSchema>;
export const defaultAppearance: SiteAppearance = {
  light: { paper: "#f8f5ef", surface: "#fcfaf6", ink: "#262421", muted: "#766f67", line: "#e8dfd1", accent: "#733d46", accentSoft: "#efe3e1" },
  dark: { paper: "#151514", surface: "#1c1b19", ink: "#f0ebe3", muted: "#aaa39a", line: "#34312c", accent: "#d8a5a9", accentSoft: "#302426" },
  readingWidth: 750, siteWidth: 1120, readingFont: "Georgia", headingFont: "Cormorant Garamond", readingLineHeight: 1.85, bodyFont: "system", defaultTheme: "system", homepageLayout: "editorial",
};

export function parseAppearance(value: unknown) { return appearanceSchema.safeParse(value); }

export async function getSiteAppearance(): Promise<SiteAppearance> {
  const setting = await db.siteSetting.findUnique({ where: { key: "site-appearance" }, select: { value: true } });
  const parsed = appearanceSchema.safeParse(setting?.value);
  return parsed.success ? parsed.data : defaultAppearance;
}

export function appearanceStyles(appearance: SiteAppearance): string {
  const theme = (mode: "light" | "dark") => {
    const colors = appearance[mode];
    return `:root[data-theme="${mode}"]{--paper:${colors.paper};--surface:${colors.surface};--ink:${colors.ink};--muted:${colors.muted};--line:${colors.line};--accent:${colors.accent};--accent-soft:${colors.accentSoft}}`;
  };
  const readingFont = appearance.readingFont === "system-serif" ? "ui-serif,Georgia,serif" : `"${appearance.readingFont}",Georgia,serif`;
  const bodyFont = appearance.bodyFont === "system" ? "ui-sans-serif,system-ui,sans-serif" : `"${appearance.bodyFont}",sans-serif`;
  return `${theme("light")}${theme("dark")}:root{--reading-width:${appearance.readingWidth}px;--site-width:${appearance.siteWidth}px;--reading-font:${readingFont};--heading-font:"${appearance.headingFont}",Georgia,serif;--reading-line-height:${appearance.readingLineHeight};--site-font:${bodyFont}}`;
}
