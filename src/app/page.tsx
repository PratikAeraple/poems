import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getPublishedPoems } from "@/lib/poems";
import { getSiteBranding } from "@/lib/branding";
import { getSiteAppearance } from "@/lib/appearance";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [poems, poemCount, branding, collections, appearance] = await Promise.all([
    getPublishedPoems(7),
    db.poem.count({ where: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } }),
    getSiteBranding(),
    db.collection.findMany({
      where: { isVisible: true, poemLinks: { some: { poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } } } },
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }], take: 3,
      select: { title: true, slug: true, description: true, poemLinks: { where: { poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } }, select: { poemId: true } } },
    }),
    getSiteAppearance(),
  ]);
  const featured = poems.find((poem) => poem.featured);
  const collectionSection = collections.length ? <section className="section"><div className="section-head"><h2>Selected collections</h2><Link className="text-link" href="/collections">Explore all collections <ArrowRight aria-hidden /></Link></div><div className="poem-list">{collections.map((collection) => <article className="poem-row" key={collection.slug}><h3><Link href={`/collections/${collection.slug}`}>{collection.title}</Link></h3><p>{collection.description || "A small gathering of published writing."} · {collection.poemLinks.length} {collection.poemLinks.length === 1 ? "piece" : "pieces"}</p></article>)}</div></section> : null;
  const featuredSection = featured ? <section className="section"><div className="section-head"><h2>Featured writing</h2><p>A moment to stay with</p></div><article className="poem-row"><h2><Link href={`/poems/${featured.slug}`}>{featured.title}</Link></h2><p>{featured.excerpt ?? `A piece by ${branding.authorName}.`}</p></article></section> : null;
  const recentSection = <section className="section"><div className="section-head"><h2>Recent writing</h2><p>{poemCount ? `${poemCount} published ${poemCount === 1 ? "piece" : "pieces"}` : "The first page is still waiting"}</p></div>
    {poems.length ? <div className="poem-list">{poems.slice(0, 6).map((poem) => <article className="poem-row" key={poem.id}><h2><Link href={`/poems/${poem.slug}`}>{poem.title}</Link></h2><p>{poem.excerpt ?? `${poem.language.toUpperCase()} · ${poem.writingType}`}</p></article>)}</div> : <div className="empty-state"><div><h3>There is room for a first poem.</h3><p>Nothing has been published here yet. When {branding.authorName} shares a piece, it will appear in this space — without a sample or borrowed words standing in for it.</p></div><Link className="text-link" href="/poems">Visit the library <ArrowRight aria-hidden /></Link></div>}
  </section>;
  const homepageSections = appearance.homepageLayout === "recent-first"
    ? [recentSection, collectionSection, featuredSection]
    : appearance.homepageLayout === "collections-first"
      ? [collectionSection, recentSection, featuredSection]
      : [collectionSection, featuredSection, recentSection];
  return <div className="shell">
    <SiteHeader />
    <main>
      <section className="hero">
        <p className="eyebrow">A small room for honest words</p>
        <h1 className="serif">{branding.tagline}</h1>
        <p className="hero-copy">{branding.introduction}</p>
        <div className="hero-actions"><Link className="button" href="/poems">Read the poems <ArrowRight aria-hidden /></Link><Link className="button secondary" href="/random">A random piece</Link><Link className="button secondary" href="/about">A little about me</Link></div>
      </section>
      {homepageSections}
    </main>
    <SiteFooter />
  </div>;
}
