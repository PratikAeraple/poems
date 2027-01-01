import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { db } from "@/lib/db";
import { publicPoemWhere } from "@/lib/poems";

export const dynamic = "force-dynamic";
export default async function CategoriesPage() {
  const categories = await db.category.findMany({ where: { isVisible: true, poemLinks: { some: { poem: publicPoemWhere } } }, orderBy: { title: "asc" }, include: { poemLinks: { where: { poem: publicPoemWhere }, select: { poemId: true } } } });
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">Browse by feeling</p><h1>Categories</h1><p>Explore public writing through its broad themes.</p></header>{categories.length ? <div className="poem-list">{categories.map((category) => <article className="poem-row" key={category.id}><h2><Link href={`/categories/${category.slug}`}>{category.title}</Link></h2><p>{category.description || `${category.poemLinks.length} published pieces`}</p></article>)}</div> : <section className="panel"><h2>Categories are taking shape</h2><p>Published writing will appear here when the author organizes it.</p></section>}</main><SiteFooter /></div>;
}
