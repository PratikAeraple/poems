import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { ConfirmForm } from "@/components/confirm-form";
import { createTagAction, deleteTagAction, updateTagAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function TagsPage({ searchParams }: { searchParams: Promise<{ error?: string; created?: string; saved?: string }> }) {
  const [admin, query] = await Promise.all([requireAdmin(), searchParams]);
  const tags = await db.tag.findMany({ orderBy: [{ title: "asc" }, { id: "asc" }], include: { poemLinks: { where: { poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } } } } });
  return <AdminShell title="Tags" admin={admin}><div className="admin-page-title"><div><p className="eyebrow">Content organization</p><h2>Tags</h2><p>Use specific, reusable subjects to help readers find related public writing.</p></div><Link className="button secondary" href="/admin/poems/new">Write a piece</Link></div>
    {query.error ? <p className="form-error" role="alert">{query.error === "slug" ? "That tag address is already in use." : "Check the tag name and address."}</p> : null}{query.created ? <p className="notice" role="status">Tag created: {query.created}</p> : null}{query.saved ? <p className="notice" role="status">Tag details saved.</p> : null}
    <section className="panel"><h3>Create a tag</h3><form className="form-stack" action={createTagAction}><div className="form-row"><label>Name<input name="title" required maxLength={80} /></label><label>Web address<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} /></label></div><button className="button" type="submit">Create tag</button></form></section>
    <section className="panel"><h3>All tags</h3>{tags.length ? <div className="collection-admin-list">{tags.map((tag) => <article className="collection-admin-row" key={tag.id}><div><h4>{tag.title}</h4><p>/{tag.slug} · {tag.poemLinks.length} public published pieces</p><form action={updateTagAction} className="form-stack category-edit-form"><input type="hidden" name="id" value={tag.id} /><div className="form-row"><label>Name<input name="title" required maxLength={80} defaultValue={tag.title} /></label><label>Web address<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} defaultValue={tag.slug} /></label></div><button className="button secondary" type="submit">Save tag</button></form></div><ConfirmForm action={deleteTagAction} message={`Delete “${tag.title}”? Poems remain intact and lose this tag.`}><input type="hidden" name="id" value={tag.id} /><button className="button secondary danger-outline" type="submit">Delete tag</button></ConfirmForm></article>)}</div> : <p className="field-hint">No tags yet. Create a tag, then assign it while writing or editing.</p>}</section>
  </AdminShell>;
}
