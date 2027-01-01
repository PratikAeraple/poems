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
import { ReaderFavouriteButton } from "@/app/account/favourite-button";
import { currentReader } from "@/lib/reader-auth";
import Link from "next/link";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function findPoem(slug: string) {
  return db.poem.findFirst({ where: { slug, status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } }, include: { categoryLinks: { where: { category: { isVisible: true } }, include: { category: { select: { title: true, slug: true } } } }, tagLinks: { include: { tag: { select: { title: true, slug: true } } } } } });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [poem, branding] = await Promise.all([findPoem(slug), getSiteBranding()]);
  if (!poem) return { title: "Writing not found", robots: { index: false, follow: false } };
  return { title: poem.seoTitle || poem.title, description: poem.seoDescription || poem.excerpt || `Original writing by ${branding.authorName}.`, alternates: { canonical: `/poems/${poem.slug}` }, robots: { index: poem.indexable, follow: poem.indexable } };
}

export default async function PoemPage({ params }: Props) {
  const { slug } = await params;
  const [poem, branding, protection, reader] = await Promise.all([findPoem(slug), getSiteBranding(), getContentProtection(), currentReader()]);
  if (!poem) notFound();
  const [comments, favourite] = await Promise.all([
    db.poemComment.findMany({ where: { poemId: poem.id, status: "APPROVED", parentId: null }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, displayName: true, body: true, createdAt: true, replies: { where: { status: "APPROVED" }, orderBy: { createdAt: "asc" }, take: 20, select: { id: true, displayName: true, body: true, createdAt: true } } } }),
    reader ? db.readerFavourite.findUnique({ where: { readerId_poemId: { readerId: reader.id, poemId: poem.id } }, select: { readerId: true } }) : Promise.resolve(null),
  ]);
  const rich = parseRichDocument(poem.contentJson);
  const effectiveProtection = effectivePoemProtection(protection, poem.protectionOverride);
  const dateLabel = (value: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(value);
  const publicComments = comments.map((comment) => ({ ...comment, createdAt: comment.createdAt.toISOString(), createdAtLabel: dateLabel(comment.createdAt), replies: comment.replies.map((reply) => ({ ...reply, createdAt: reply.createdAt.toISOString(), createdAtLabel: dateLabel(reply.createdAt), replies: [] })) }));
  return <div className="shell"><SiteHeader /><main className="poem-reading"><p className="eyebrow">{poem.writingType}</p><h1>{poem.title}</h1><p className="poem-meta">By {branding.authorName}{poem.publishedAt ? ` · ${new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "America/Toronto" }).format(poem.publishedAt)}` : ""}</p>{poem.categoryLinks.length || poem.tagLinks.length ? <nav className="poem-taxonomy-links" aria-label="Browse related writing">{poem.categoryLinks.map(({ category }) => <Link key={`category:${category.slug}`} href={`/categories/${category.slug}`}>{category.title}</Link>)}{poem.tagLinks.map(({ tag }) => <Link key={`tag:${tag.slug}`} href={`/poems?tag=${encodeURIComponent(tag.slug)}`}>#{tag.title}</Link>)}</nav> : null}<ReadingExperience><ProtectedPoem title={poem.title} language={poem.language} authorName={branding.authorName} year={new Date().getFullYear()} canonicalUrl={`https://poems.brutehack.com/poems/${poem.slug}`} settings={effectiveProtection}>{rich ? <RichPoem document={rich} /> : poem.content}</ProtectedPoem></ReadingExperience><div className="poem-actions"><PoemLikeButton slug={poem.slug} /><SavePoemButton slug={poem.slug} title={poem.title} /><ReaderFavouriteButton slug={poem.slug} initiallySaved={Boolean(favourite)} signedIn={Boolean(reader)} /></div><PoemComments slug={poem.slug} comments={publicComments} /><p className="legal-note">© {branding.authorName}. {branding.copyrightText}</p></main><SiteFooter /></div>;
}
