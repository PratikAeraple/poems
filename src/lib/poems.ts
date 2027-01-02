import { db } from "@/lib/db";

export const publicPoemWhere = {
  status: "PUBLISHED" as const,
  visibility: "PUBLIC" as const,
  publishedAt: { lte: new Date() },
};

export async function getPublishedPoems(take = 7) {
  return db.poem.findMany({
    where: publicPoemWhere,
    orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
    take: Math.max(1, Math.min(20, Math.trunc(take) || 7)),
    select: { id: true, title: true, slug: true, excerpt: true, language: true, writingType: true, publishedAt: true, featured: true },
  });
}
