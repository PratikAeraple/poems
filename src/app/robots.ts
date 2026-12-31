import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots { const base = process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com"; return { rules: [{ userAgent: "*", allow: ["/", "/poems", "/collections", "/about", "/privacy", "/copyright"], disallow: ["/admin", "/api/"] }], sitemap: `${base}/sitemap.xml` }; }
