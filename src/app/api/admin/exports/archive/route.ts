import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSiteBranding } from "@/lib/branding";
import { buildPoemArchive } from "@/lib/poem-archive";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const MAX_POEMS = 500;
const MAX_REVISIONS = 500;
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET() {
  if (!await currentAdmin()) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: privateHeaders });
  const [poems, branding] = await Promise.all([
    db.poem.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: MAX_POEMS + 1, select: { id: true, title: true, slug: true, content: true, contentJson: true, language: true, writingType: true, status: true, visibility: true, originalDate: true, publishedAt: true, createdAt: true, updatedAt: true } }),
    getSiteBranding(),
  ]);
  if (poems.length > MAX_POEMS) return NextResponse.json({ error: "archive_too_large", limit: MAX_POEMS }, { status: 413, headers: privateHeaders });
  const revisions = poems.length ? await db.poemRevision.findMany({ where: { poemId: { in: poems.map((poem) => poem.id) } }, orderBy: [{ createdAt: "asc" }, { version: "asc" }], take: MAX_REVISIONS + 1, select: { poemId: true, version: true, title: true, content: true, contentJson: true, sha256: true, createdAt: true, admin: { select: { displayName: true } }, poem: { select: { slug: true } } } }) : [];
  if (revisions.length > MAX_REVISIONS) return NextResponse.json({ error: "archive_too_large", revisionLimit: MAX_REVISIONS }, { status: 413, headers: privateHeaders });
  const sourceBytes = poems.reduce((total, poem) => total + Buffer.byteLength(poem.content, "utf8") + Buffer.byteLength(JSON.stringify(poem.contentJson ?? null), "utf8"), 0)
    + revisions.reduce((total, revision) => total + Buffer.byteLength(revision.content, "utf8") + Buffer.byteLength(JSON.stringify(revision.contentJson ?? null), "utf8"), 0);
  if (sourceBytes > MAX_SOURCE_BYTES) return NextResponse.json({ error: "archive_too_large", maxSourceBytes: MAX_SOURCE_BYTES }, { status: 413, headers: privateHeaders });
  const archive = await buildPoemArchive(poems, branding.authorName, new Date(), revisions.map((revision) => ({ poemSlug: revision.poem.slug, version: revision.version, title: revision.title, content: revision.content, contentJson: revision.contentJson, sha256: revision.sha256, createdAt: revision.createdAt, administrator: revision.admin.displayName })));
  return new NextResponse(archive as BodyInit, { headers: { ...privateHeaders, "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="words-by-simran-author-archive.zip"' } });
}
