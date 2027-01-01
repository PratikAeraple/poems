import { getSiteBranding } from "@/lib/branding";
import { db } from "@/lib/db";
import { buildRssFeed } from "@/lib/rss";

export const dynamic = "force-dynamic";

export async function GET() {
  const [branding, poems] = await Promise.all([
    getSiteBranding(),
    db.poem.findMany({
      where: { status: "PUBLISHED", visibility: "PUBLIC", indexable: true, publishedAt: { lte: new Date() } },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 50,
      select: { title: true, slug: true, excerpt: true, publishedAt: true },
    }),
  ]);
  const xml = buildRssFeed({
    baseUrl: process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com",
    siteName: branding.siteName,
    authorName: branding.authorName,
    introduction: branding.introduction,
    poems,
  });
  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
