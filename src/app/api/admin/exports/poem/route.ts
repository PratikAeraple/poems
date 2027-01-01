import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSiteBranding } from "@/lib/branding";
import { poemExportMarkdown, poemExportRecord, poemExportText } from "@/lib/poem-export";
import { poemDocx } from "@/lib/poem-docx";
import { poemPdf } from "@/lib/poem-pdf";
import { parseRichDocument } from "@/lib/rich-content";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const url = new URL(request.url);
  const id = url.searchParams.get("id") ?? "";
  const format = url.searchParams.get("format") ?? "txt";
  if (!id || id.length > 32 || !["txt", "md", "json", "docx", "pdf"].includes(format)) return NextResponse.json({ error: "invalid_export_request" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const [poem, branding] = await Promise.all([
    db.poem.findUnique({ where: { id }, select: { id: true, title: true, slug: true, content: true, contentJson: true, language: true, writingType: true, status: true, visibility: true, originalDate: true, publishedAt: true, createdAt: true, updatedAt: true } }),
    getSiteBranding(),
  ]);
  if (!poem) return NextResponse.json({ error: "poem_not_found" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const safeSlug = poem.slug.replace(/[^a-z0-9-]/g, "-").slice(0, 120) || "poem";
  if (format === "docx") {
    const content = await poemDocx({ title: poem.title, author: branding.authorName, content: poem.content, language: poem.language, document: parseRichDocument(poem.contentJson), originalDate: poem.originalDate, publishedAt: poem.publishedAt });
    return new NextResponse(content as BodyInit, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": `attachment; filename=\"${safeSlug}.docx\"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  }
  if (format === "pdf") {
    const content = await poemPdf({ title: poem.title, author: branding.authorName, content: poem.content, language: poem.language, document: parseRichDocument(poem.contentJson), originalDate: poem.originalDate });
    return new NextResponse(content as BodyInit, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename=\"${safeSlug}.pdf\"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  }
  const content = format === "json" ? JSON.stringify(poemExportRecord(poem, branding.authorName), null, 2) : format === "md" ? poemExportMarkdown(poem, branding.authorName) : poemExportText(poem, branding.authorName);
  const contentType = format === "json" ? "application/json; charset=utf-8" : format === "md" ? "text/markdown; charset=utf-8" : "text/plain; charset=utf-8";
  return new NextResponse(content, { headers: { "Content-Type": contentType, "Content-Disposition": `attachment; filename="${safeSlug}.${format}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
