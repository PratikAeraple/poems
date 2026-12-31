import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getPublishedPoems } from "@/lib/poems";
import { getSiteBranding } from "@/lib/branding";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  return { title: "Poems", description: `Browse original poems and writing by ${branding.authorName}.` };
}

export default async function PoemsPage() {
  const poems = await getPublishedPoems();
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">The library</p><h1>Poems & writing</h1><p>Each piece is kept as it was written, with its own pauses, spaces, and silences.</p></header>
    {poems.length ? <div className="poem-list">{poems.map((poem) => <article className="poem-row" key={poem.id}><h2><Link href={`/poems/${poem.slug}`}>{poem.title}</Link></h2><p>{poem.excerpt ?? `${poem.language.toUpperCase()} · ${poem.writingType}`}</p></article>)}</div> : <section className="panel"><h3>The library is quiet for now.</h3><p>Published work will appear here when it is ready to be shared.</p></section>}</main><SiteFooter /></div>;
}
