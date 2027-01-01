import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { RestoreRevisionForm } from "@/components/restore-revision-form";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseRichDocument, RichPoem } from "@/lib/rich-content";

export const dynamic = "force-dynamic";

export default async function ComparePoemRevision({ params, searchParams }: { params: Promise<{ id: string; revisionId: string }>; searchParams: Promise<{ error?: string }> }) {
  const admin = await requireAdmin();
  const [{ id, revisionId }, query] = await Promise.all([params, searchParams]);
  const [poem, revision] = await Promise.all([
    db.poem.findUnique({ where: { id } }),
    db.poemRevision.findFirst({ where: { id: revisionId, poemId: id } }),
  ]);
  if (!poem || !revision) notFound();
  const previous = parseRichDocument(revision.contentJson);
  const current = parseRichDocument(poem.contentJson);
  const date = (value: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(value);
  return <AdminShell title="Compare saved writing" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Revision comparison</p><h2>Version {revision.version} and current writing</h2><p>Saved {date(revision.createdAt)} · Current updated {date(poem.updatedAt)}</p></div><Link className="button secondary" href={`/admin/poems/${id}`}>Back to writing</Link></div>
    {query.error === "conflict" ? <p className="form-error" role="alert">The poem changed since this comparison opened. Reload the current writing and compare again.</p> : null}
    {query.error === "media" ? <p className="form-error" role="alert">A saved image is not public. Make each referenced image public before restoring this revision to published writing.</p> : null}
    <div className="revision-compare"><section className="panel"><h3>Saved version {revision.version} · {revision.title}</h3><article className="admin-writing-preview" lang={poem.language} dir={poem.language === "ur" ? "rtl" : "auto"}>{previous ? <RichPoem document={previous} /> : revision.content}</article></section><section className="panel"><h3>Current · {poem.title}</h3><article className="admin-writing-preview" lang={poem.language} dir={poem.language === "ur" ? "rtl" : "auto"}>{current ? <RichPoem document={current} /> : poem.content}</article></section></div>
    <section className="panel revision-restore"><div><h3>Restore saved version {revision.version}</h3><p>Restoring creates a new revision from this saved title and writing. The current version remains in history. Other publishing settings stay as they are.</p></div><RestoreRevisionForm poemId={id} revisionId={revision.id} expectedUpdatedAt={poem.updatedAt.toISOString()} /></section>
  </AdminShell>;
}
