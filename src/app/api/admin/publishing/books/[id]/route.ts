import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { manuscriptDocx, manuscriptEpub, manuscriptMarkdown, manuscriptPdf, manuscriptPlainText, type Manuscript } from "@/lib/book-manuscript";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await currentAdmin()) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const { id } = await params;
  const format = new URL(request.url).searchParams.get("format") ?? "epub";
  if (id.length > 32 || !["epub", "docx", "pdf", "md", "txt"].includes(format)) return NextResponse.json({ error: "invalid_export_request" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const project = await db.bookProject.findUnique({ where: { id }, include: { sections: { orderBy: { sortOrder: "asc" }, include: { entries: { orderBy: { sortOrder: "asc" } } } } } });
  if (!project) return NextResponse.json({ error: "book_project_not_found" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const book: Manuscript = { title: project.title, subtitle: project.subtitle, authorName: project.authorName, dedication: project.dedication, preface: project.preface, acknowledgements: project.acknowledgements, copyrightNotice: project.copyrightNotice, biography: project.biography, trimSize: project.trimSize, sections: project.sections.map((section) => ({ title: section.title, entries: section.entries.map(({ title, content, language, startOnNewPage }) => ({ title, content, language, startOnNewPage })) })) };
  const safeName = project.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100) || "poetry-manuscript";
  const common = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (format === "epub") {
    try {
      const output = await manuscriptEpub(book, randomUUID());
      return new NextResponse(output as BodyInit, { headers: { ...common, "Content-Type": "application/epub+zip", "Content-Disposition": `attachment; filename="${safeName}.epub"` } });
    } catch {
      return NextResponse.json({ error: "book_has_no_entries_or_exceeds_export_limits" }, { status: 422, headers: common });
    }
  }
  if (format === "docx") {
    const output = await manuscriptDocx(book);
    return new NextResponse(output as BodyInit, { headers: { ...common, "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": `attachment; filename="${safeName}.docx"` } });
  }
  if (format === "pdf") {
    try {
      const output = await manuscriptPdf(book);
      return new NextResponse(output as BodyInit, { headers: { ...common, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${safeName}.pdf"` } });
    } catch {
      return NextResponse.json({ error: "book_has_no_entries_or_export_failed" }, { status: 422, headers: common });
    }
  }
  const output = format === "md" ? manuscriptMarkdown(book) : manuscriptPlainText(book);
  return new NextResponse(output, { headers: { ...common, "Content-Type": format === "md" ? "text/markdown; charset=utf-8" : "text/plain; charset=utf-8", "Content-Disposition": `attachment; filename="${safeName}.${format}"` } });
}
