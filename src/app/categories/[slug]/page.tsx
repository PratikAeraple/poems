import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { db } from "@/lib/db";
import { publicPoemWhere } from "@/lib/poems";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = await db.category.findFirst({ where: { slug, isVisible: true, poemLinks: { some: { poem: publicPoemWhere } } }, select: { title: true, description: true } });
  return category ? { title: category.title, description: category.description || `Public writing in ${category.title}.` } : { title: "Category not found" };
}
export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const category = await db.category.findFirst({ where: { slug, isVisible: true, poemLinks: { some: { poem: publicPoemWhere } } }, select: { id: true, title: true, description: true } });
  if (!category) notFound();
  const requestedPage = /^\d+$/.test(query.page ?? "") ? Math.max(1, Math.min(10_000, Number(query.page))) : 1;
  const total = await db.poemCategory.count({ where: { categoryId: category.id, poem: publicPoemWhere } });
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pages);
  const links = await db.poemCategory.findMany({ where: { categoryId: category.id, poem: publicPoemWhere }, orderBy: [{ poem: { publishedAt: "desc" } }, { poemId: "asc" }], skip: (page - 1) * pageSize, take: pageSize, select: { poem: { select: { slug: true, title: true, excerpt: true, language: true, writingType: true } } } });
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow"><Link href="/categories">Categories</Link></p><h1>{category.title}</h1><p>{category.description || "Public writing gathered around this theme."}</p></header>{links.length ? <div className="poem-list">{links.map(({ poem }) => <article className="poem-row" key={poem.slug}><h2><Link href={`/poems/${poem.slug}`}>{poem.title}</Link></h2><p>{poem.excerpt ?? `${poem.language.toUpperCase()} · ${poem.writingType}`}</p></article>)}</div> : <section className="panel"><h2>No public writing yet</h2><p>Pieces in this category will appear here when published.</p></section>}{pages > 1 ? <nav className="analytics-pagination" aria-label="Category pages"><span>Page {page} of {pages}</span>{page > 1 ? <Link className="button secondary" href={`/categories/${slug}?page=${page - 1}`}>Previous</Link> : null}{page < pages ? <Link className="button secondary" href={`/categories/${slug}?page=${page + 1}`}>Next</Link> : null}</nav> : null}</main><SiteFooter /></div>;
}
