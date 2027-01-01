import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { publicPoemWhere } from "@/lib/poems";
import { getSiteBranding } from "@/lib/branding";
import { db } from "@/lib/db";
import { torontoDateStart } from "@/lib/analytics-report";

export const dynamic = "force-dynamic";
const pageSize = 20;
const sortOptions = ["newest", "oldest", "title"] as const;
type SortOption = typeof sortOptions[number];
export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  return { title: "Poems", description: `Browse original poems and writing by ${branding.authorName}.` };
}

export default async function PoemsPage({ searchParams }: { searchParams: Promise<{ q?: string; collection?: string; category?: string; tag?: string; language?: string; type?: string; year?: string; sort?: string; page?: string }> }) {
  const query = await searchParams;
  const rawSearch = query.q?.trim().slice(0, 100) ?? "";
  const [languages, types, years, collections, categories, tags] = await Promise.all([
    db.poem.findMany({ where: publicPoemWhere, distinct: ["language"], select: { language: true }, orderBy: { language: "asc" } }),
    db.poem.findMany({ where: publicPoemWhere, distinct: ["writingType"], select: { writingType: true }, orderBy: { writingType: "asc" } }),
    db.$queryRaw<Array<{ year: number }>>`SELECT DISTINCT EXTRACT(YEAR FROM ("publishedAt" AT TIME ZONE 'America/Toronto'))::int AS year FROM "Poem" WHERE "status" = 'PUBLISHED' AND "visibility" = 'PUBLIC' AND "publishedAt" <= NOW() ORDER BY year DESC`,
    db.collection.findMany({ where: { isVisible: true, poemLinks: { some: { poem: publicPoemWhere } } }, select: { id: true, slug: true, title: true }, orderBy: [{ sortOrder: "asc" }, { title: "asc" }] }),
    db.category.findMany({ where: { isVisible: true, poemLinks: { some: { poem: publicPoemWhere } } }, select: { id: true, slug: true, title: true }, orderBy: { title: "asc" } }),
    db.tag.findMany({ where: { poemLinks: { some: { poem: publicPoemWhere } } }, select: { id: true, slug: true, title: true }, orderBy: { title: "asc" } }),
  ]);
  const selectedLanguage = languages.some((item) => item.language === query.language) ? query.language : undefined;
  const selectedType = types.some((item) => item.writingType === query.type) ? query.type : undefined;
  const selectedCollection = collections.some((item) => item.slug === query.collection) ? query.collection : undefined;
  const selectedCategory = categories.some((item) => item.slug === query.category) ? query.category : undefined;
  const selectedTag = tags.some((item) => item.slug === query.tag) ? query.tag : undefined;
  const requestedYear = /^\d{4}$/.test(query.year ?? "") ? Number(query.year) : 0;
  const selectedYear = years.some((item) => item.year === requestedYear) ? requestedYear : undefined;
  const sort: SortOption = sortOptions.includes(query.sort as SortOption) ? query.sort as SortOption : "newest";
  const requestedPage = /^\d+$/.test(query.page ?? "") ? Number(query.page) : 1;
  const page = Math.max(1, Math.min(10_000, requestedPage));
  const yearStart = selectedYear ? torontoDateStart(`${selectedYear}-01-01`) : null;
  const nextYearStart = selectedYear ? torontoDateStart(`${selectedYear + 1}-01-01`) : null;
  const where = {
    ...publicPoemWhere,
    ...(rawSearch.length >= 2 ? { OR: [{ title: { contains: rawSearch, mode: "insensitive" as const } }, { excerpt: { contains: rawSearch, mode: "insensitive" as const } }, { content: { contains: rawSearch, mode: "insensitive" as const } }] } : {}),
    ...(selectedLanguage ? { language: selectedLanguage } : {}),
    ...(selectedType ? { writingType: selectedType } : {}),
    ...(selectedCollection ? { collectionLinks: { some: { collection: { slug: selectedCollection, isVisible: true } } } } : {}),
    ...(selectedCategory ? { categoryLinks: { some: { category: { slug: selectedCategory, isVisible: true } } } } : {}),
    ...(selectedTag ? { tagLinks: { some: { tag: { slug: selectedTag } } } } : {}),
    ...(yearStart && nextYearStart ? { publishedAt: { gte: yearStart, lt: nextYearStart } } : {}),
  };
  const orderBy = sort === "title" ? [{ title: "asc" as const }, { id: "asc" as const }] : sort === "oldest" ? [{ publishedAt: "asc" as const }, { id: "asc" as const }] : [{ publishedAt: "desc" as const }, { id: "asc" as const }];
  const total = await db.poem.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  const poems = await db.poem.findMany({ where, orderBy, take: pageSize, skip: (safePage - 1) * pageSize, select: { id: true, title: true, slug: true, excerpt: true, language: true, writingType: true, publishedAt: true } });
  const params = new URLSearchParams();
  for (const [key, value] of [["q", rawSearch], ["collection", selectedCollection], ["category", selectedCategory], ["tag", selectedTag], ["language", selectedLanguage], ["type", selectedType], ["year", selectedYear?.toString()], ["sort", sort]] as const) if (value) params.set(key, value);
  const pageHref = (nextPage: number) => { const next = new URLSearchParams(params); next.set("page", String(nextPage)); return `/poems?${next}`; };
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">The library</p><h1>Poems &amp; writing</h1><p>Each piece is kept as it was written, with its own pauses, spaces, and silences.</p></header>
    <form className="poem-library-filters" method="get" aria-label="Filter the poetry library"><label>Search public writing<input type="search" name="q" maxLength={100} minLength={2} defaultValue={rawSearch} placeholder="Title or a phrase" /></label><label>Collection<select name="collection" defaultValue={selectedCollection ?? ""}><option value="">All collections</option>{collections.map((item) => <option key={item.id} value={item.slug}>{item.title}</option>)}</select></label><label>Category<select name="category" defaultValue={selectedCategory ?? ""}><option value="">All categories</option>{categories.map((item) => <option key={item.id} value={item.slug}>{item.title}</option>)}</select></label><label>Tag<select name="tag" defaultValue={selectedTag ?? ""}><option value="">All tags</option>{tags.map((item) => <option key={item.id} value={item.slug}>{item.title}</option>)}</select></label><label>Language<select name="language" defaultValue={selectedLanguage ?? ""}><option value="">All languages</option>{languages.map((item) => <option key={item.language} value={item.language}>{item.language.toUpperCase()}</option>)}</select></label><label>Writing type<select name="type" defaultValue={selectedType ?? ""}><option value="">All types</option>{types.map((item) => <option key={item.writingType} value={item.writingType}>{item.writingType}</option>)}</select></label><label>Published year<select name="year" defaultValue={selectedYear?.toString() ?? ""}><option value="">All years</option>{years.map((item) => <option key={item.year} value={String(item.year)}>{item.year}</option>)}</select></label><label>Sort<select name="sort" defaultValue={sort}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="title">Title</option></select></label><button className="button" type="submit">Apply filters</button></form>
    <div className="section-head poem-library-result-head"><h2>Library</h2><p>{total} {total === 1 ? "piece" : "pieces"}{total ? ` · page ${safePage} of ${pageCount}` : ""}</p></div>
    {poems.length ? <div className="poem-list">{poems.map((poem) => <article className="poem-row" key={poem.id}><h2><Link href={`/poems/${poem.slug}`}>{poem.title}</Link></h2><p>{poem.excerpt ?? `${poem.language.toUpperCase()} · ${poem.writingType}`}</p></article>)}</div> : <section className="panel"><h3>{rawSearch.length >= 2 || selectedCollection || selectedCategory || selectedTag || selectedLanguage || selectedType || selectedYear ? "No writing matches these filters." : "The library is quiet for now."}</h3><p>{rawSearch.length >= 2 || selectedCollection || selectedCategory || selectedTag || selectedLanguage || selectedType || selectedYear ? "Try a different phrase or clear one of the filters." : "Published work will appear here when it is ready to be shared."}</p></section>}
    {pageCount > 1 ? <nav className="analytics-pagination" aria-label="Poetry library pages"><span>Page {safePage} of {pageCount}</span>{safePage > 1 ? <Link className="button secondary" href={pageHref(safePage - 1)}>Previous</Link> : null}{safePage < pageCount ? <Link className="button secondary" href={pageHref(safePage + 1)}>Next</Link> : null}</nav> : null}
  </main><SiteFooter /></div>;
}
