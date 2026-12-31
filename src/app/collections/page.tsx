import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { db } from "@/lib/db";
import { getSiteBranding } from "@/lib/branding";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  return { title: "Collections", description: `Explore selected collections of writing by ${branding.authorName}.` };
}

export default async function CollectionsPage() {
  const collections = await db.collection.findMany({ where: { isVisible: true, poemLinks: { some: { poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } } } }, include: { poemLinks: { where: { poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } } } }, orderBy: [{ sortOrder: "asc" }, { title: "asc" }] });
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">Gathered writing</p><h1>Collections</h1><p>Writing brought together by feeling, memory, and the moments between them.</p></header>
    {collections.length ? <div className="poem-list">{collections.map((collection) => <article className="poem-row" key={collection.id}><h2><Link href={`/collections/${collection.slug}`}>{collection.title}</Link></h2><p>{collection.description || "A collection of selected writing."} · {collection.poemLinks.length} {collection.poemLinks.length === 1 ? "piece" : "pieces"}</p></article>)}</div> : <section className="panel"><h3>No collections have been published.</h3><p>There is no sample content here. Public collections will appear when they are created and contain published writing.</p></section>}</main><SiteFooter /></div>;
}
