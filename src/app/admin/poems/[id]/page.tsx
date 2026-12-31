import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ExternalLink, FilePenLine, RotateCcw, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { setPoemStatusAction } from "@/app/admin/actions";
import { parseRichDocument, RichPoem } from "@/lib/rich-content";

export const dynamic = "force-dynamic";
export default async function PoemAdminDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const poem = await db.poem.findUnique({ where: { id }, include: { revisions: { orderBy: { version: "desc" }, take: 10 } } });
  if (!poem) notFound();
  const wordCount = poem.content.trim().split(/\s+/u).filter(Boolean).length;
  const rich = parseRichDocument(poem.contentJson);
  return <AdminShell title={poem.title} admin={admin}><div className="admin-page-title"><div><p className="eyebrow">{poem.status.toLowerCase()} · {poem.language}</p><h2>{poem.title}</h2><p>{wordCount} words · {poem.revisions.length} saved version{poem.revisions.length === 1 ? "" : "s"}</p></div><div className="button-row"><Link className="button secondary" href={`/admin/poems/${id}/edit`}><FilePenLine aria-hidden /> Edit</Link>{poem.status === "PUBLISHED" && poem.visibility === "PUBLIC" ? <Link className="button secondary" href={`/poems/${poem.slug}`} target="_blank"><ExternalLink aria-hidden /> View public page</Link> : null}</div></div>
    <div className="detail-grid"><section className="panel"><h3>Writing preview</h3><article className="admin-writing-preview" lang={poem.language} dir={poem.language === "ur" ? "rtl" : "auto"}>{rich ? <RichPoem document={rich} /> : poem.content}</article></section><aside className="panel"><h3>Publishing</h3><dl className="detail-list"><div><dt>Status</dt><dd><span className={`badge badge-${poem.status.toLowerCase()}`}>{poem.status.toLowerCase()}</span></dd></div><div><dt>Web address</dt><dd>/{poem.slug}</dd></div><div><dt>Created</dt><dd>{new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(poem.createdAt)}</dd></div><div><dt>Updated</dt><dd>{new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(poem.updatedAt)}</dd></div></dl>
      {poem.status === "PUBLISHED" ? <form action={setPoemStatusAction}><input type="hidden" name="id" value={poem.id} /><button className="button secondary" name="status" value="DRAFT"><RotateCcw aria-hidden /> Unpublish to draft</button></form> : null}
      {poem.status !== "ARCHIVED" && poem.status !== "TRASH" ? <form action={setPoemStatusAction} className="action-form"><input type="hidden" name="id" value={poem.id} /><button className="button secondary" name="status" value="ARCHIVED"><Archive aria-hidden /> Archive</button></form> : <form action={setPoemStatusAction} className="action-form"><input type="hidden" name="id" value={poem.id} /><button className="button secondary" name="status" value="DRAFT"><RotateCcw aria-hidden /> Restore to draft</button></form>}
      {poem.status === "TRASH" ? <p className="field-hint">This piece is in trash. It can be restored to a draft.</p> : null}
      <form action={setPoemStatusAction} className="action-form"><input type="hidden" name="id" value={poem.id} /><button className="button danger-outline" name="status" value="TRASH"><Trash2 aria-hidden /> Move to trash</button></form>
    </aside></div>
    <section className="panel"><h3>Revision history</h3><p>Every saved content change keeps a SHA-256 checksum and timestamp. These records support version tracking; they are not a guarantee of legal ownership.</p><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Version</th><th>Saved</th><th>Content checksum</th></tr></thead><tbody>{poem.revisions.map((revision) => <tr key={revision.id}><td>{revision.version}</td><td>{new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(revision.createdAt)}</td><td><code>{revision.sha256}</code></td></tr>)}</tbody></table></div></section>
  </AdminShell>;
}
