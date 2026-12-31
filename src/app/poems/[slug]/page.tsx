import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProtectedPoem } from "@/components/protected-poem";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function findPoem(slug: string) {
  return db.poem.findFirst({ where: { slug, status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const poem = await findPoem(slug);
  if (!poem) return { title: "Writing not found", robots: { index: false, follow: false } };
  return { title: poem.seoTitle || poem.title, description: poem.seoDescription || poem.excerpt || `Original writing by Pratik Aeraple.`, alternates: { canonical: `/poems/${poem.slug}` }, robots: { index: poem.indexable, follow: poem.indexable } };
}

export default async function PoemPage({ params }: Props) {
  const { slug } = await params;
  const poem = await findPoem(slug);
  if (!poem) notFound();
  return <div className="shell"><SiteHeader /><main className="poem-reading"><p className="eyebrow">{poem.writingType}</p><h1>{poem.title}</h1><p className="poem-meta">By Pratik Aeraple{poem.publishedAt ? ` · ${new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "America/Toronto" }).format(poem.publishedAt)}` : ""}</p><ProtectedPoem title={poem.title} language={poem.language} canonicalUrl={`https://poems.brutehack.com/poems/${poem.slug}`}>{poem.content}</ProtectedPoem><p className="legal-note">© Pratik Aeraple. All rights reserved. Please share the original link.</p></main><SiteFooter /></div>;
}
