import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProtectedPoem } from "@/components/protected-poem";
import { db } from "@/lib/db";
import { getSiteBranding } from "@/lib/branding";
import { parseRichDocument, RichPoem } from "@/lib/rich-content";
import { effectivePoemProtection, getContentProtection } from "@/lib/content-protection";
import { PoemLikeButton } from "@/components/poem-like-button";
import { ReadingExperience } from "@/components/reading-experience";
import { PoemComments } from "@/components/poem-comments";
import { SavePoemButton } from "@/components/save-poem-button";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function findPoem(slug: string) {
  return db.poem.findFirst({ where: { slug, status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [poem, branding] = await Promise.all([findPoem(slug), getSiteBranding()]);
  if (!poem) return { title: "Writing not found", robots: { index: false, follow: false } };
  return { title: poem.seoTitle || poem.title, description: poem.seoDescription || poem.excerpt || `Original writing by ${branding.authorName}.`, alternates: { canonical: `/poems/${poem.slug}` }, robots: { index: poem.indexable, follow: poem.indexable } };
}

export default async function PoemPage({ params }: Props) {
  const { slug } = await params;
  const [poem, branding, protection] = await Promise.all([findPoem(slug), getSiteBranding(), getContentProtection()]);
  if (!poem) notFound();
  const comments = await db.poemComment.findMany({ where: { poemId: poem.id, status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, displayName: true, body: true, createdAt: true } });
  const rich = parseRichDocument(poem.contentJson);
  const effectiveProtection = effectivePoemProtection(protection, poem.protectionOverride);
  const publicComments = comments.map((comment) => ({ ...comment, createdAt: comment.createdAt.toISOString(), createdAtLabel: new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(comment.createdAt) }));
  return <div className="shell"><SiteHeader /><main className="poem-reading"><p className="eyebrow">{poem.writingType}</p><h1>{poem.title}</h1><p className="poem-meta">By {branding.authorName}{poem.publishedAt ? ` · ${new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "America/Toronto" }).format(poem.publishedAt)}` : ""}</p><ReadingExperience><ProtectedPoem title={poem.title} language={poem.language} authorName={branding.authorName} year={new Date().getFullYear()} canonicalUrl={`https://poems.brutehack.com/poems/${poem.slug}`} settings={effectiveProtection}>{rich ? <RichPoem document={rich} /> : poem.content}</ProtectedPoem></ReadingExperience><div className="poem-actions"><PoemLikeButton slug={poem.slug} /><SavePoemButton slug={poem.slug} title={poem.title} /></div><PoemComments slug={poem.slug} comments={publicComments} /><p className="legal-note">© {branding.authorName}. {branding.copyrightText}</p></main><SiteFooter /></div>;
}
