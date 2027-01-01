export type FeedPoem = { title: string; slug: string; excerpt: string | null; publishedAt: Date | null };

export function escapeXml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

export function buildRssFeed(input: {
  baseUrl: string;
  siteName: string;
  authorName: string;
  introduction: string;
  poems: FeedPoem[];
  generatedAt?: Date;
}): string {
  const base = input.baseUrl.replace(/\/+$/, "");
  const items = input.poems.map((poem) => {
    const url = `${base}/poems/${encodeURIComponent(poem.slug)}`;
    const description = poem.excerpt ? `<description>${escapeXml(poem.excerpt.slice(0, 320))}</description>` : "";
    const date = poem.publishedAt ? `<pubDate>${poem.publishedAt.toUTCString()}</pubDate>` : "";
    return `<item><title>${escapeXml(poem.title)}</title><link>${escapeXml(url)}</link><guid isPermaLink="true">${escapeXml(url)}</guid>${description}${date}<author>${escapeXml(input.authorName)}</author></item>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escapeXml(input.siteName)}</title><link>${escapeXml(base)}</link><description>${escapeXml(input.introduction)}</description><language>en</language><lastBuildDate>${(input.generatedAt ?? new Date()).toUTCString()}</lastBuildDate>${items}</channel></rss>`;
}
