import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function findCollection(slug: string) {
  return db.collection.findFirst({
    where: { slug, isVisible: true },
    include: {
      poemLinks: {
        where: { poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } },
        include: { poem: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const collection = await findCollection(slug);
  return collection ? { title: collection.title, description: collection.description || `Selected writing from ${collection.title}.` } : { title: "Collection not found" };
}

export default async function CollectionPage({ params }: Props) {
  const { slug } = await params;
  const collection = await findCollection(slug);
  if (!collection) notFound();
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">A collection</p><h1>{collection.title}</h1>{collection.description ? <p>{collection.description}</p> : null}</header>
    {collection.poemLinks.length ? <div className="poem-list">{collection.poemLinks.map(({ poem }) => <article className="poem-row" key={poem.id}><h2><Link href={`/poems/${poem.slug}`}>{poem.title}</Link></h2><p>{poem.excerpt ?? `${poem.language.toUpperCase()} · ${poem.writingType}`}</p></article>)}</div> : <section className="panel"><h3>This collection is being prepared.</h3></section>}</main><SiteFooter /></div>;
}
