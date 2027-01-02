import { z } from "zod";
import { db } from "@/lib/db";

export const defaultBranding = {
  siteName: "Words by Simran",
  authorName: "Simran",
  tagline: "Some things are easier to write than to say.",
  introduction: "Poems, fragments, and thoughts gathered here for the moments that ask to be put into words.",
  biography: "This is a personal writing space by Simran. The words here are shared in their own time, and kept as they were written.",
  copyrightText: "All rights reserved. Please share the original link.",
  socialLinks: [] as Array<{ label: string; url: string }>,
};

const socialLinkSchema = z.object({
  label: z.string().trim().min(1).max(32),
  url: z.string().trim().url().max(2048).refine((value) => { try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; } catch { return false; } }, "Use an HTTPS URL without embedded credentials."),
});
const brandingSchema = z.object({
  siteName: z.string().trim().min(1).max(80),
  authorName: z.string().trim().min(1).max(120),
  tagline: z.string().trim().min(1).max(180),
  introduction: z.string().trim().min(1).max(500),
  biography: z.string().trim().max(5000),
  copyrightText: z.string().trim().min(1).max(250),
  socialLinks: z.array(socialLinkSchema).max(8).default([]),
});

export type SiteBranding = z.infer<typeof brandingSchema>;

export async function getSiteBranding(): Promise<SiteBranding> {
  const setting = await db.siteSetting.findUnique({ where: { key: "site-branding" }, select: { value: true } });
  const parsed = brandingSchema.safeParse(setting?.value);
  return parsed.success ? parsed.data : defaultBranding;
}

export function parseBranding(value: unknown) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return brandingSchema.safeParse(value);
  const input = value as Record<string, unknown>;
  if (typeof input.socialLinksText === "string") {
    const lines = input.socialLinksText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const socialLinks = lines.map((line) => {
      const separator = line.indexOf("|");
      return separator < 0 ? { label: "", url: "" } : { label: line.slice(0, separator).trim(), url: line.slice(separator + 1).trim() };
    });
    return brandingSchema.safeParse({ ...input, socialLinks });
  }
  return brandingSchema.safeParse(input);
}

export function formatSocialLinks(links: Array<{ label: string; url: string }>) {
  return links.map((link) => `${link.label} | ${link.url}`).join("\n");
}
