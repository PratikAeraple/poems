import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { createBookProjectAction, duplicateBookProjectAction, setBookArchivedAction } from "@/app/admin/actions";

export const dynamic = "force-dynamic";
const sizes = ["5x8", "5.5x8.5", "6x9", "A5"];

export default async function BooksPage() {
  const admin = await requireAdmin();
  const [projects, poems] = await Promise.all([
    db.bookProject.findMany({ orderBy: [{ archivedAt: "asc" }, { updatedAt: "desc" }], include: { sections: { include: { entries: true } } }, take: 100 }),
    db.poem.findMany({ where: { status: { not: "TRASH" } }, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, language: true, status: true }, take: 200 }),
  ]);
  return <AdminShell title="Book manuscripts" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Publishing</p><h2>Book manuscripts</h2><p>Arrange private snapshots of your writing into chapters and export a reflowable EPUB or editable Word manuscript. Source poems are not changed.</p></div><Link className="button secondary" href="/admin/publishing/exports">Author exports</Link></div>
    <section className="panel"><h3>Start a book project</h3><form action={createBookProjectAction} className="stack-form">
      <label>Book title<input name="title" required maxLength={180} /></label>
      <div className="form-row"><label>Subtitle<input name="subtitle" maxLength={240} /></label><label>Print size<select name="trimSize" defaultValue="6x9">{sizes.map((size) => <option key={size} value={size}>{size === "A5" ? "A5" : `${size} inches`}</option>)}</select></label></div>
      <label>Dedication<textarea name="dedication" maxLength={4000} rows={2} /></label>
      <label>Preface<textarea name="preface" maxLength={12_000} rows={4} /></label>
      <label>Acknowledgements<textarea name="acknowledgements" maxLength={8000} rows={3} /></label>
      <label>Copyright page notice<textarea name="copyrightNotice" maxLength={2000} rows={3} placeholder="Leave blank to use the author and current year automatically." /></label>
      <label>Author biography<textarea name="biography" maxLength={8000} rows={3} /></label>
      <label>Choose writing to snapshot<select name="poemIds" multiple required size={Math.min(8, Math.max(3, poems.length))}>{poems.map((poem) => <option key={poem.id} value={poem.id}>{poem.title} · {poem.status.toLowerCase()} · {poem.language}</option>)}</select><span className="field-help">Use Command-click or Ctrl-click to select multiple pieces. A project can hold up to 100 snapshots.</span></label>
      <button className="button" type="submit">Create manuscript project</button>
    </form></section>
    <section className="section"><div className="section-head"><div><p className="eyebrow">Your work</p><h3>Saved projects</h3></div></div>
      {projects.length ? <div className="book-project-list">{projects.map((project) => { const count = project.sections.reduce((sum, section) => sum + section.entries.length, 0); return <article className="panel book-project-card" key={project.id}><div><span className={`status-pill${project.archivedAt ? " muted" : ""}`}>{project.archivedAt ? "Archived" : "In progress"}</span><h4><Link href={`/admin/publishing/books/${project.id}`}>{project.title}</Link></h4>{project.subtitle ? <p>{project.subtitle}</p> : null}<small>{count} snapshot{count === 1 ? "" : "s"} · {project.sections.length} chapter{project.sections.length === 1 ? "" : "s"} · {project.trimSize} · updated {new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(project.updatedAt)}</small></div><div className="author-export-actions"><Link className="button secondary" href={`/admin/publishing/books/${project.id}`}>Open project</Link><a className="button secondary" href={`/api/admin/publishing/books/${project.id}?format=epub`}>EPUB</a><a className="button secondary" href={`/api/admin/publishing/books/${project.id}?format=docx`}>Word</a><a className="button secondary" href={`/api/admin/publishing/books/${project.id}?format=pdf`}>PDF</a><form action={duplicateBookProjectAction}><input type="hidden" name="id" value={project.id} /><button className="button secondary" type="submit">Duplicate project</button></form><form action={setBookArchivedAction}><input type="hidden" name="id" value={project.id} /><input type="hidden" name="archived" value={project.archivedAt ? "false" : "true"} /><button className="button secondary" type="submit">{project.archivedAt ? "Restore" : "Archive"}</button></form></div></article>; })}</div> : <div className="panel-empty"><h3>No manuscript projects yet</h3><p>Choose some writing above to create your first saved book project.</p></div>}
    </section>
  </AdminShell>;
}
