import { z } from "zod";
import { db } from "@/lib/db";

export const defaultBranding = {
  siteName: "Words by Simran",
  authorName: "Simran",
  tagline: "Some things are easier to write than to say.",
  introduction: "Poems, fragments, and thoughts gathered here for the moments that ask to be put into words.",
  biography: "This is a personal writing space by Simran. The words here are shared in their own time, and kept as they were written.",
  copyrightText: "All rights reserved. Please share the original link.",
};

const brandingSchema = z.object({
  siteName: z.string().trim().min(1).max(80),
  authorName: z.string().trim().min(1).max(120),
  tagline: z.string().trim().min(1).max(180),
  introduction: z.string().trim().min(1).max(500),
  biography: z.string().trim().max(5000),
  copyrightText: z.string().trim().min(1).max(250),
});

export type SiteBranding = z.infer<typeof brandingSchema>;

export async function getSiteBranding(): Promise<SiteBranding> {
  const setting = await db.siteSetting.findUnique({ where: { key: "site-branding" }, select: { value: true } });
  const parsed = brandingSchema.safeParse(setting?.value);
  return parsed.success ? parsed.data : defaultBranding;
}

export function parseBranding(value: unknown) {
  return brandingSchema.safeParse(value);
}
