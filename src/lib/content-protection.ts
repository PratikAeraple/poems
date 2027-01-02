import { z } from "zod";
import { db } from "@/lib/db";

const schema = z.object({
  preset: z.enum(["standard", "strict", "maximum", "custom"]),
  enabled: z.boolean(),
  disableSelection: z.boolean(),
  blockContextMenu: z.boolean(),
  blockCopy: z.boolean(),
  blockDrag: z.boolean(),
  restrictPrinting: z.boolean(),
  restrictBrowserSave: z.boolean(),
  watermarkEnabled: z.boolean(),
  repeatedWatermark: z.boolean(),
  concealWhenHidden: z.boolean(),
  sessionWatermarkEnabled: z.boolean().default(false),
  logProtectionEvents: z.boolean().default(true),
  watermarkText: z.string().trim().min(1).max(160),
  watermarkOpacity: z.number().min(0.03).max(0.25),
  watermarkRotation: z.number().min(-60).max(60),
  watermarkColor: z.string().regex(/^#[0-9a-f]{6}$/i).default("#806452"),
  watermarkFontSize: z.number().int().min(8).max(36).default(16),
  watermarkHorizontalSpacing: z.number().int().min(20).max(180).default(60),
  watermarkVerticalSpacing: z.number().int().min(20).max(180).default(42),
  warningMessage: z.string().trim().min(1).max(180),
});

const poemOverrideSchema = z.object({
  enabled: z.boolean(),
  disableSelection: z.boolean(),
  blockContextMenu: z.boolean(),
  blockCopy: z.boolean(),
  blockDrag: z.boolean(),
  restrictPrinting: z.boolean(),
  restrictBrowserSave: z.boolean(),
  watermarkEnabled: z.boolean(),
  repeatedWatermark: z.boolean(),
  watermarkText: z.string().trim().min(1).max(160).optional(),
  watermarkOpacity: z.number().min(0.03).max(0.25).optional(),
  watermarkRotation: z.number().min(-60).max(60).optional(),
  watermarkColor: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  watermarkFontSize: z.number().int().min(8).max(36).optional(),
  watermarkHorizontalSpacing: z.number().int().min(20).max(180).optional(),
  watermarkVerticalSpacing: z.number().int().min(20).max(180).optional(),
  warningMessage: z.string().trim().min(1).max(180).optional(),
  concealWhenHidden: z.boolean(),
  sessionWatermarkEnabled: z.boolean().optional(),
});

export type ContentProtectionSettings = z.infer<typeof schema>;
export type PoemProtectionOverride = z.infer<typeof poemOverrideSchema>;

export const defaultContentProtection: ContentProtectionSettings = {
  preset: "maximum",
  enabled: true,
  disableSelection: true,
  blockContextMenu: true,
  blockCopy: true,
  blockDrag: true,
  restrictPrinting: true,
  restrictBrowserSave: true,
  watermarkEnabled: true,
  repeatedWatermark: true,
  concealWhenHidden: false,
  sessionWatermarkEnabled: false,
  logProtectionEvents: true,
  watermarkText: "© {author} · poems.brutehack.com",
  watermarkOpacity: 0.07,
  watermarkRotation: -30,
  watermarkColor: "#806452",
  watermarkFontSize: 16,
  watermarkHorizontalSpacing: 60,
  watermarkVerticalSpacing: 42,
  warningMessage: "Some words are meant to be felt, not copied.",
};

const presets: Record<Exclude<ContentProtectionSettings["preset"], "custom">, Partial<ContentProtectionSettings>> = {
  standard: { enabled: true, disableSelection: false, blockContextMenu: false, blockCopy: false, blockDrag: false, restrictPrinting: false, restrictBrowserSave: false, watermarkEnabled: true, repeatedWatermark: false, concealWhenHidden: false },
  strict: { enabled: true, disableSelection: true, blockContextMenu: true, blockCopy: true, blockDrag: true, restrictPrinting: true, restrictBrowserSave: true, watermarkEnabled: true, repeatedWatermark: true, concealWhenHidden: false },
  maximum: { enabled: true, disableSelection: true, blockContextMenu: true, blockCopy: true, blockDrag: true, restrictPrinting: true, restrictBrowserSave: true, watermarkEnabled: true, repeatedWatermark: true, concealWhenHidden: false },
};

export function contentProtectionPreset(value: unknown, preset: ContentProtectionSettings["preset"]) {
  const parsed = schema.safeParse(value);
  const base = parsed.success ? parsed.data : defaultContentProtection;
  return preset === "custom" ? { ...base, preset } : { ...base, ...presets[preset], preset };
}

export function parseContentProtection(value: unknown) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) return parsed;
  if (parsed.data.preset === "standard" || parsed.data.preset === "strict" || parsed.data.preset === "maximum") {
    return schema.safeParse({ ...parsed.data, ...presets[parsed.data.preset] });
  }
  return parsed;
}

export async function getContentProtection(): Promise<ContentProtectionSettings> {
  const row = await db.siteSetting.findUnique({ where: { key: "content-protection" }, select: { value: true } });
  const parsed = parseContentProtection(row?.value);
  return parsed.success ? parsed.data : defaultContentProtection;
}

export function parsePoemProtectionOverride(value: unknown) {
  return poemOverrideSchema.safeParse(value);
}

export function effectivePoemProtection(global: ContentProtectionSettings, value: unknown): ContentProtectionSettings {
  const override = parsePoemProtectionOverride(value);
  return override.success ? { ...global, ...override.data, preset: "custom" } : global;
}
