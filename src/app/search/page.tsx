import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { publicPoemWhere } from "@/lib/poems";
import { db } from "@/lib/db";
import { getSiteBranding } from "@/lib/branding";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  return { title: "Search", description: `Search public poems and writing by ${branding.authorName}.`, robots: { index: false, follow: true } };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const raw = (await searchParams).q ?? "";
  const query = raw.trim().slice(0, 120);
  const results = query.length >= 2 ? await db.poem.findMany({
    where: { ...publicPoemWhere, OR: [{ title: { contains: query, mode: "insensitive" } }, { excerpt: { contains: query, mode: "insensitive" } }, { content: { contains: query, mode: "insensitive" } }] },
    select: { id: true, title: true, slug: true, excerpt: true, language: true, writingType: true, publishedAt: true },
    orderBy: { publishedAt: "desc" },
    take: 30,
  }) : [];
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">Find a piece</p><h1>Search the library</h1><p>Search titles, excerpts, and public writing. Private drafts are never included.</p></header>
    <form className="search-form" method="get"><label htmlFor="q">Search terms</label><div><input id="q" name="q" type="search" minLength={2} maxLength={120} defaultValue={query} placeholder="A word, a phrase, a feeling" /><button className="button" type="submit">Search</button></div></form>
    {query.length >= 2 ? <section className="section"><div className="section-head"><h2>Results</h2><p>{results.length} {results.length === 1 ? "piece" : "pieces"}{results.length === 30 ? " · showing first 30" : ""}</p></div>{results.length ? <div className="poem-list">{results.map((poem) => <article className="poem-row" key={poem.id}><h2><Link href={`/poems/${poem.slug}`}>{poem.title}</Link></h2><p>{poem.excerpt ?? `${poem.language.toUpperCase()} · ${poem.writingType}`}</p></article>)}</div> : <p className="field-hint">No public writing matched those words.</p>}</section> : null}</main><SiteFooter /></div>;
}
