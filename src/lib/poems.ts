import { db } from "@/lib/db";

export const publicPoemWhere = {
  status: "PUBLISHED" as const,
  visibility: "PUBLIC" as const,
  publishedAt: { lte: new Date() },
};

export async function getPublishedPoems() {
  return db.poem.findMany({
    where: publicPoemWhere,
    orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
    select: { id: true, title: true, slug: true, excerpt: true, content: true, language: true, writingType: true, publishedAt: true, featured: true },
  });
}
