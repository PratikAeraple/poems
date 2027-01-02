import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { db } from "@/lib/db";
import { getSiteBranding } from "@/lib/branding";
import { publicPoemWhere } from "@/lib/poems";
import { torontoDateStart } from "@/lib/analytics-report";

export const dynamic = "force-dynamic";
const pageSize = 20;
const sortOptions = ["newest", "oldest", "title"] as const;
type SortOption = typeof sortOptions[number];
type Params = { q?: string; collection?: string; language?: string; type?: string; year?: string; sort?: string; page?: string };
export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  return { title: "Search", description: `Search public poems and writing by ${branding.authorName}.`, robots: { index: false, follow: true } };
}
export default async function SearchPage({ searchParams }: { searchParams: Promise<Params> }) {
  const query = await searchParams;
  const raw = query.q?.trim().slice(0, 120) ?? "";
  const [collections, languages, types, years] = await Promise.all([
    db.collection.findMany({ where: { isVisible: true, poemLinks: { some: { poem: publicPoemWhere } } }, select: { id: true, slug: true, title: true }, orderBy: [{ sortOrder: "asc" }, { title: "asc" }] }),
    db.poem.findMany({ where: publicPoemWhere, distinct: ["language"], select: { language: true }, orderBy: { language: "asc" } }),
    db.poem.findMany({ where: publicPoemWhere, distinct: ["writingType"], select: { writingType: true }, orderBy: { writingType: "asc" } }),
    db.$queryRaw<Array<{ year: number }>>`SELECT DISTINCT EXTRACT(YEAR FROM ("publishedAt" AT TIME ZONE 'America/Toronto'))::int AS year FROM "Poem" WHERE "status" = 'PUBLISHED' AND "visibility" = 'PUBLIC' AND "publishedAt" <= NOW() ORDER BY year DESC`,
  ]);
  const collection = collections.some((item) => item.slug === query.collection) ? query.collection : undefined;
  const language = languages.some((item) => item.language === query.language) ? query.language : undefined;
  const type = types.some((item) => item.writingType === query.type) ? query.type : undefined;
  const yearValue = /^\d{4}$/.test(query.year ?? "") ? Number(query.year) : 0;
  const year = years.some((item) => item.year === yearValue) ? yearValue : undefined;
  const sort: SortOption = sortOptions.includes(query.sort as SortOption) ? query.sort as SortOption : "newest";
  const requestedPage = Number.parseInt(query.page ?? "1", 10);
  const page = Number.isInteger(requestedPage) ? Math.max(1, Math.min(10_000, requestedPage)) : 1;
  const yearStart = year ? torontoDateStart(`${year}-01-01`) : null;
  const nextYearStart = year ? torontoDateStart(`${year + 1}-01-01`) : null;
  const where = { ...publicPoemWhere,
    ...(raw.length >= 2 ? { OR: [{ title: { contains: raw, mode: "insensitive" as const } }, { excerpt: { contains: raw, mode: "insensitive" as const } }, { content: { contains: raw, mode: "insensitive" as const } }] } : {}),
    ...(collection ? { collectionLinks: { some: { collection: { slug: collection, isVisible: true } } } } : {}),
    ...(language ? { language } : {}), ...(type ? { writingType: type } : {}),
    ...(yearStart && nextYearStart ? { publishedAt: { gte: yearStart, lt: nextYearStart } } : {}),
  };
  const orderBy = sort === "title" ? [{ title: "asc" as const }, { id: "asc" as const }] : sort === "oldest" ? [{ publishedAt: "asc" as const }, { id: "asc" as const }] : [{ publishedAt: "desc" as const }, { id: "asc" as const }];
  const [total, poems] = await Promise.all([db.poem.count({ where }), db.poem.findMany({ where, orderBy, take: pageSize, skip: (page - 1) * pageSize, select: { id: true, title: true, slug: true, excerpt: true, language: true, writingType: true, publishedAt: true } })]);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  const href = (nextPage: number) => { const params = new URLSearchParams(); for (const [key, value] of [["q", raw], ["collection", collection], ["language", language], ["type", type], ["year", year?.toString()], ["sort", sort]] as const) if (value) params.set(key, value); params.set("page", String(nextPage)); return `/search?${params}`; };
  const hasFilters = Boolean(raw || collection || language || type || year);
  return <div className="shell"><SiteHeader /><main><header className="page-intro search-intro"><p className="eyebrow">Find a piece</p><h1>Search the library</h1><p>Explore public writing by title, phrase, language, type, collection, or year.</p></header>
    <form className="library-search" method="get" aria-label="Search and filter public writing"><label className="library-search-query">Search terms<input id="q" name="q" type="search" maxLength={120} defaultValue={raw} placeholder="A word, a phrase, a feeling" /></label><div className="library-search-filters"><label>Collection<select name="collection" defaultValue={collection ?? ""}><option value="">All collections</option>{collections.map((item) => <option key={item.id} value={item.slug}>{item.title}</option>)}</select></label><label>Language<select name="language" defaultValue={language ?? ""}><option value="">All languages</option>{languages.map((item) => <option key={item.language} value={item.language}>{item.language.toUpperCase()}</option>)}</select></label><label>Writing type<select name="type" defaultValue={type ?? ""}><option value="">All types</option>{types.map((item) => <option key={item.writingType} value={item.writingType}>{item.writingType}</option>)}</select></label><label>Published year<select name="year" defaultValue={year?.toString() ?? ""}><option value="">All years</option>{years.map((item) => <option key={item.year} value={String(item.year)}>{item.year}</option>)}</select></label><label>Sort<select name="sort" defaultValue={sort}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="title">Title A–Z</option></select></label></div><div className="library-search-actions"><button className="button" type="submit">Search</button><Link className="button secondary" href="/search">Reset filters</Link></div></form>
    <section className="section search-results" aria-live="polite"><div className="section-head"><h2>{hasFilters ? "Results" : "Recent writing"}</h2><p>{total} {total === 1 ? "piece" : "pieces"}{total ? ` · page ${safePage} of ${pageCount}` : ""}</p></div>{poems.length ? <div className="poem-list">{poems.map((poem) => <article className="poem-row" key={poem.id}><h3><Link href={`/poems/${poem.slug}`}>{poem.title}</Link></h3><p>{poem.excerpt ?? `${poem.language.toUpperCase()} · ${poem.writingType}`}</p></article>)}</div> : <div className="search-empty"><p>{hasFilters ? "No public writing matches these filters." : "There is no public writing to search yet."}</p>{hasFilters ? <Link className="text-link" href="/search">Clear filters</Link> : null}</div>}{pageCount > 1 ? <nav className="analytics-pagination" aria-label="Search result pages"><span>Page {safePage} of {pageCount}</span>{safePage > 1 ? <Link className="button secondary" href={href(safePage - 1)}>Previous</Link> : null}{safePage < pageCount ? <Link className="button secondary" href={href(safePage + 1)}>Next</Link> : null}</nav> : null}</section>
  </main><SiteFooter /></div>;
}
