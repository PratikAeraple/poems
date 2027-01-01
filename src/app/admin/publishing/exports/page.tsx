import Link from "next/link";
import { Download } from "lucide-react";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const pageSize = 30;
const statuses = ["ALL", "DRAFT", "PUBLISHED", "SCHEDULED", "ARCHIVED", "TRASH"] as const;

export default async function AuthorExportsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const search = (query.q ?? "").trim().slice(0, 120);
  const requestedStatus = statuses.find((status) => status === query.status) ?? "ALL";
  const requestedPage = /^\d{1,6}$/.test(query.page ?? "") ? Number(query.page) : 1;
  const where = { ...(search ? { title: { contains: search, mode: "insensitive" as const } } : {}), ...(requestedStatus === "ALL" ? {} : { status: requestedStatus }) };
  const total = await db.poem.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const poems = await db.poem.findMany({ where, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], select: { id: true, title: true, status: true, language: true, updatedAt: true }, skip: (page - 1) * pageSize, take: pageSize });
  const pageHref = (nextPage: number) => `/admin/publishing/exports?${new URLSearchParams({ ...(search ? { q: search } : {}), ...(requestedStatus !== "ALL" ? { status: requestedStatus } : {}), page: String(nextPage) })}`;
  return <AdminShell title="Author exports" admin={admin}><div className="admin-page-title"><div><p className="eyebrow">Publishing</p><h2>Export original writing</h2><p>Download an individual poem while preserving its Unicode text and line breaks. Each file includes a SHA-256 checksum of the stored plain-text revision.</p></div>{poems.length ? <a className="button" href="/api/admin/exports/archive"><Download aria-hidden />Download full archive</a> : null}</div>
    <section className="panel"><h3>Poems and writing</h3><form className="analytics-filter-form" method="get" aria-label="Filter author exports"><label htmlFor="export-search">Search title</label><input id="export-search" name="q" type="search" maxLength={120} defaultValue={search} /><label htmlFor="export-status">Status</label><select id="export-status" name="status" defaultValue={requestedStatus}>{statuses.map((status) => <option key={status} value={status}>{status === "ALL" ? "All statuses" : status.toLowerCase()}</option>)}</select><button className="button secondary" type="submit">Filter exports</button></form><p className="analytics-footnote" aria-live="polite">{total.toLocaleString()} matching piece{total === 1 ? "" : "s"} · page {page} of {pageCount}</p>{poems.length ? <div className="author-export-list">{poems.map((poem) => <article className="author-export-row" key={poem.id}><div><strong>{poem.title}</strong><span>{poem.status.toLowerCase()} · {poem.language} · updated {new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(poem.updatedAt)}</span></div><div className="author-export-actions"><Link className="button secondary" href={`/api/admin/exports/poem?id=${encodeURIComponent(poem.id)}&format=txt`}><Download aria-hidden />Text</Link><Link className="button secondary" href={`/api/admin/exports/poem?id=${encodeURIComponent(poem.id)}&format=md`}><Download aria-hidden />Markdown</Link><Link className="button secondary" href={`/api/admin/exports/poem?id=${encodeURIComponent(poem.id)}&format=json`}><Download aria-hidden />JSON</Link><Link className="button secondary" href={`/api/admin/exports/poem?id=${encodeURIComponent(poem.id)}&format=docx`}><Download aria-hidden />Word</Link><Link className="button secondary" href={`/api/admin/exports/poem?id=${encodeURIComponent(poem.id)}&format=pdf`}><Download aria-hidden />PDF</Link></div></article>)}</div> : <div className="panel-empty"><Download aria-hidden /><h3>{search || requestedStatus !== "ALL" ? "No matching writing" : "No writing to export"}</h3><p>{search || requestedStatus !== "ALL" ? "Try another title or status filter." : "Once you save a poem or draft, its author-only export options will appear here."}</p></div>}{pageCount > 1 ? <nav className="analytics-pagination" aria-label="Author export pages"><span>Page {page} of {pageCount}</span>{page > 1 ? <Link className="button secondary" href={pageHref(page - 1)}>Previous</Link> : null}{page < pageCount ? <Link className="button secondary" href={pageHref(page + 1)}>Next</Link> : null}</nav> : null}</section>
    <p className="analytics-footnote">Exports include private and unpublished writing because this page is administrator-only. Keep downloaded files in a private location. Checksums identify file content but are not legal proof of authorship.</p><Link className="text-link" href="/admin/poems">Back to writing</Link>
  </AdminShell>;
}
