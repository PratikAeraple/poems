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
  const tag = await db.tag.findFirst({ where: { slug, poemLinks: { some: { poem: publicPoemWhere } } }, select: { title: true } });
  return tag ? { title: `#${tag.title}`, description: `Public writing tagged ${tag.title}.` } : { title: "Tag not found" };
}

export default async function TagPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const tag = await db.tag.findFirst({ where: { slug, poemLinks: { some: { poem: publicPoemWhere } } }, select: { id: true, title: true } });
  if (!tag) notFound();
  const requestedPage = /^\d+$/.test(query.page ?? "") ? Math.max(1, Math.min(10_000, Number(query.page))) : 1;
  const total = await db.poemTag.count({ where: { tagId: tag.id, poem: publicPoemWhere } });
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pages);
  const links = await db.poemTag.findMany({ where: { tagId: tag.id, poem: publicPoemWhere }, orderBy: [{ poem: { publishedAt: "desc" } }, { poemId: "asc" }], skip: (page - 1) * pageSize, take: pageSize, select: { poem: { select: { slug: true, title: true, excerpt: true, language: true, writingType: true } } } });
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow"><Link href="/tags">Writing by topic</Link></p><h1>#{tag.title}</h1><p>Public writing gathered under this topic.</p></header>{links.length ? <div className="poem-list">{links.map(({ poem }) => <article className="poem-row" key={poem.slug}><h2><Link href={`/poems/${poem.slug}`}>{poem.title}</Link></h2><p>{poem.excerpt ?? `${poem.language.toUpperCase()} · ${poem.writingType}`}</p></article>)}</div> : <section className="panel"><h2>No public writing yet</h2><p>Pieces will appear here when they are published with this tag.</p></section>}{pages > 1 ? <nav className="analytics-pagination" aria-label="Tag pages"><span>Page {page} of {pages}</span>{page > 1 ? <Link className="button secondary" href={`/tags/${slug}?page=${page - 1}`}>Previous</Link> : null}{page < pages ? <Link className="button secondary" href={`/tags/${slug}?page=${page + 1}`}>Next</Link> : null}</nav> : null}</main><SiteFooter /></div>;
}
