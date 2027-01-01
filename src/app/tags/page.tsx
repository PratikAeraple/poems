import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { db } from "@/lib/db";
import { publicPoemWhere } from "@/lib/poems";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tags", description: "Browse public writing by topic." };

export default async function TagsPage() {
  const tags = await db.tag.findMany({ where: { poemLinks: { some: { poem: publicPoemWhere } } }, orderBy: [{ title: "asc" }, { id: "asc" }], select: { id: true, slug: true, title: true, poemLinks: { where: { poem: publicPoemWhere }, select: { poemId: true } } } });
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">The library</p><h1>Writing by topic</h1><p>Explore public pieces gathered under specific subjects.</p></header>{tags.length ? <div className="topic-list">{tags.map((tag) => <article className="topic-row" key={tag.id}><h2><Link href={`/tags/${tag.slug}`}>#{tag.title}</Link></h2><p>{tag.poemLinks.length} public {tag.poemLinks.length === 1 ? "piece" : "pieces"}</p></article>)}</div> : <section className="panel"><h2>Topics will appear here</h2><p>Public writing will be browseable by tag when the author adds those labels.</p></section>}</main><SiteFooter /></div>;
}
