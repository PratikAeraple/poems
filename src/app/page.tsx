import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getPublishedPoems } from "@/lib/poems";
import { getSiteBranding } from "@/lib/branding";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [poems, poemCount, branding] = await Promise.all([getPublishedPoems(7), db.poem.count({ where: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } }), getSiteBranding()]);
  const featured = poems.find((poem) => poem.featured);
  return <div className="shell">
    <SiteHeader />
    <main>
      <section className="hero">
        <p className="eyebrow">A small room for honest words</p>
        <h1 className="serif">{branding.tagline}</h1>
        <p className="hero-copy">{branding.introduction}</p>
        <div className="hero-actions"><Link className="button" href="/poems">Read the poems <ArrowRight aria-hidden /></Link><Link className="button secondary" href="/random">A random piece</Link><Link className="button secondary" href="/about">A little about me</Link></div>
      </section>
      {featured ? <section className="section"><div className="section-head"><h2>Featured writing</h2><p>A moment to stay with</p></div><article className="poem-row"><h2><Link href={`/poems/${featured.slug}`}>{featured.title}</Link></h2><p>{featured.excerpt ?? `A piece by ${branding.authorName}.`}</p></article></section> : null}
      <section className="section"><div className="section-head"><h2>Recent writing</h2><p>{poemCount ? `${poemCount} published ${poemCount === 1 ? "piece" : "pieces"}` : "The first page is still waiting"}</p></div>
        {poems.length ? <div className="poem-list">{poems.slice(0, 6).map((poem) => <article className="poem-row" key={poem.id}><h2><Link href={`/poems/${poem.slug}`}>{poem.title}</Link></h2><p>{poem.excerpt ?? `${poem.language.toUpperCase()} · ${poem.writingType}`}</p></article>)}</div> : <div className="empty-state"><div><h3>There is room for a first poem.</h3><p>Nothing has been published here yet. When {branding.authorName} shares a piece, it will appear in this space — without a sample or borrowed words standing in for it.</p></div><Link className="text-link" href="/poems">Visit the library <ArrowRight aria-hidden /></Link></div>}
      </section>
    </main>
    <SiteFooter />
  </div>;
}
