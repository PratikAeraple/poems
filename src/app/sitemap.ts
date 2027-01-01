import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { publicPoemWhere } from "@/lib/poems";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com").replace(/\/+$/, "");
  const [poems, collections, categories, tags] = await Promise.all([
    db.poem.findMany({ where: { ...publicPoemWhere, indexable: true }, select: { slug: true, updatedAt: true } }),
    db.collection.findMany({ where: { isVisible: true, poemLinks: { some: { poem: publicPoemWhere } } }, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ where: { isVisible: true, poemLinks: { some: { poem: publicPoemWhere } } }, select: { slug: true, updatedAt: true } }),
    db.tag.findMany({ where: { poemLinks: { some: { poem: publicPoemWhere } } }, select: { slug: true, updatedAt: true } }),
  ]);
  const pages: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/poems`, changeFrequency: "weekly", priority: .8 },
    { url: `${base}/collections`, changeFrequency: "weekly", priority: .7 },
    { url: `${base}/categories`, changeFrequency: "monthly", priority: .45 },
    { url: `${base}/tags`, changeFrequency: "monthly", priority: .4 },
    { url: `${base}/about`, changeFrequency: "monthly", priority: .5 },
    { url: `${base}/guestbook`, changeFrequency: "monthly", priority: .35 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: .2 },
    { url: `${base}/copyright`, changeFrequency: "yearly", priority: .2 },
  ];
  return [...pages, ...collections.map((item) => ({ url: `${base}/collections/${item.slug}`, lastModified: item.updatedAt, changeFrequency: "monthly" as const, priority: .55 })), ...categories.map((item) => ({ url: `${base}/categories/${item.slug}`, lastModified: item.updatedAt, changeFrequency: "monthly" as const, priority: .4 })), ...tags.map((item) => ({ url: `${base}/tags/${item.slug}`, lastModified: item.updatedAt, changeFrequency: "monthly" as const, priority: .35 })), ...poems.map((item) => ({ url: `${base}/poems/${item.slug}`, lastModified: item.updatedAt, changeFrequency: "monthly" as const, priority: .7 }))];
}
