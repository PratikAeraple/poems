import Link from "next/link";
import { Download } from "lucide-react";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AuthorExportsPage() {
  const admin = await requireAdmin();
  const poems = await db.poem.findMany({ orderBy: { updatedAt: "desc" }, select: { id: true, title: true, status: true, language: true, updatedAt: true }, take: 250 });
  return <AdminShell title="Author exports" admin={admin}><div className="admin-page-title"><div><p className="eyebrow">Publishing</p><h2>Export original writing</h2><p>Download an individual poem while preserving its Unicode text and line breaks. Each file includes a SHA-256 checksum of the stored plain-text revision.</p></div>{poems.length ? <a className="button" href="/api/admin/exports/archive"><Download aria-hidden />Download full archive</a> : null}</div>
    {poems.length ? <section className="panel"><h3>Poems and writing</h3><div className="author-export-list">{poems.map((poem) => <article className="author-export-row" key={poem.id}><div><strong>{poem.title}</strong><span>{poem.status.toLowerCase()} · {poem.language} · updated {new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(poem.updatedAt)}</span></div><div className="author-export-actions"><Link className="button secondary" href={`/api/admin/exports/poem?id=${encodeURIComponent(poem.id)}&format=txt`}><Download aria-hidden />Text</Link><Link className="button secondary" href={`/api/admin/exports/poem?id=${encodeURIComponent(poem.id)}&format=md`}><Download aria-hidden />Markdown</Link><Link className="button secondary" href={`/api/admin/exports/poem?id=${encodeURIComponent(poem.id)}&format=json`}><Download aria-hidden />JSON</Link><Link className="button secondary" href={`/api/admin/exports/poem?id=${encodeURIComponent(poem.id)}&format=docx`}><Download aria-hidden />Word</Link><Link className="button secondary" href={`/api/admin/exports/poem?id=${encodeURIComponent(poem.id)}&format=pdf`}><Download aria-hidden />PDF</Link></div></article>)}</div></section> : <section className="panel-empty"><Download aria-hidden /><h3>No writing to export</h3><p>Once you save a poem or draft, its author-only export options will appear here.</p></section>}
    <p className="analytics-footnote">Exports include private and unpublished writing because this page is administrator-only. Keep downloaded files in a private location. Checksums identify file content but are not legal proof of authorship.</p><Link className="text-link" href="/admin/poems">Back to writing</Link>
  </AdminShell>;
}
