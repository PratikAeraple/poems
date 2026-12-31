import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> { const base = process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com"; const poems = await db.poem.findMany({ where: { status: "PUBLISHED", visibility: "PUBLIC", indexable: true, publishedAt: { lte: new Date() } }, select: { slug: true, updatedAt: true } }); return [{ url: base, changeFrequency: "weekly", priority: 1 }, { url: `${base}/poems`, changeFrequency: "weekly", priority: .8 }, ...poems.map((poem) => ({ url: `${base}/poems/${poem.slug}`, lastModified: poem.updatedAt, changeFrequency: "monthly" as const, priority: .7 }))]; }
