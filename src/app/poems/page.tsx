import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { publicPoemWhere } from "@/lib/poems";
import { getSiteBranding } from "@/lib/branding";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const pageSize = 20;
export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  return { title: "Poems", description: `Browse original poems and writing by ${branding.authorName}.` };
}

export default async function PoemsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const requestedPage = Number.parseInt((await searchParams).page ?? "1", 10);
  const page = Number.isInteger(requestedPage) ? Math.max(1, Math.min(requestedPage, 10_000)) : 1;
  const total = await db.poem.count({ where: publicPoemWhere });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  const poems = await db.poem.findMany({ where: publicPoemWhere, orderBy: [{ publishedAt: "desc" }, { id: "asc" }], take: pageSize, skip: (safePage - 1) * pageSize, select: { id: true, title: true, slug: true, excerpt: true, language: true, writingType: true } });
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">The library</p><h1>Poems &amp; writing</h1><p>Each piece is kept as it was written, with its own pauses, spaces, and silences.</p><Link className="text-link library-search-link" href="/search">Find a particular piece <span aria-hidden="true">↗</span></Link></header>
    <div className="section-head poem-library-result-head"><h2>Library</h2><p>{total} {total === 1 ? "piece" : "pieces"}{total ? ` · page ${safePage} of ${pageCount}` : ""}</p></div>
    {poems.length ? <div className="poem-list">{poems.map((poem) => <article className="poem-row" key={poem.id}><h2><Link href={`/poems/${poem.slug}`}>{poem.title}</Link></h2><p>{poem.excerpt ?? `${poem.language.toUpperCase()} · ${poem.writingType}`}</p></article>)}</div> : <section className="panel"><h3>The library is quiet for now.</h3><p>Published work will appear here when it is ready to be shared.</p></section>}
    {pageCount > 1 ? <nav className="analytics-pagination" aria-label="Poetry library pages"><span>Page {safePage} of {pageCount}</span>{safePage > 1 ? <Link className="button secondary" href={`/poems?page=${safePage - 1}`}>Previous</Link> : null}{safePage < pageCount ? <Link className="button secondary" href={`/poems?page=${safePage + 1}`}>Next</Link> : null}</nav> : null}
  </main><SiteFooter /></div>;
}
