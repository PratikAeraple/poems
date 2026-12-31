import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { ConfirmForm } from "@/components/confirm-form";
import { createCollectionAction, deleteCollectionAction, setCollectionVisibilityAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ManageCollections({ searchParams }: { searchParams: Promise<{ error?: string; created?: string }> }) {
  const [admin, collections, query] = await Promise.all([requireAdmin(), db.collection.findMany({ include: { poemLinks: { where: { poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } } } }, orderBy: [{ sortOrder: "asc" }, { title: "asc" }] }), searchParams]);
  return <AdminShell title="Collections" admin={admin}><div className="admin-page-title"><div><p className="eyebrow">Organize writing</p><h2>Collections</h2><p>Group public work and choose when each collection is visible.</p></div><Link className="button secondary" href="/admin/poems/new">Write a piece</Link></div>
    {query.error ? <p className="form-error" role="alert">{query.error === "slug" ? "That collection address already exists." : "Check the name and web address, then try again."}</p> : null}
    {query.created ? <p className="notice" role="status">Collection “{query.created}” was created.</p> : null}
    <section className="panel"><h3>Create a collection</h3><form className="form-stack collection-create" action={createCollectionAction}><div className="form-row"><div className="field"><label htmlFor="collection-title">Name</label><input id="collection-title" name="title" maxLength={120} required /></div><div className="field"><label htmlFor="collection-slug">Web address</label><input id="collection-slug" name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={120} required /></div></div><div className="field"><label htmlFor="collection-description">Description</label><textarea id="collection-description" name="description" maxLength={2000} rows={3} /></div><button className="button" type="submit">Create collection</button></form></section>
    <section className="panel"><h3>All collections</h3>{collections.length ? <div className="collection-admin-list">{collections.map((collection) => <article className="collection-admin-row" key={collection.id}><div><h4>{collection.title}</h4><p>/{collection.slug} · {collection.poemLinks.length} published {collection.poemLinks.length === 1 ? "piece" : "pieces"}</p><p>{collection.description || "No description yet."}</p></div><div className="collection-admin-actions"><span className={`badge ${collection.isVisible ? "badge-published" : "badge-archived"}`}>{collection.isVisible ? "Visible" : "Hidden"}</span><form action={setCollectionVisibilityAction}><input type="hidden" name="id" value={collection.id} /><input type="hidden" name="visible" value={String(!collection.isVisible)} /><button className="button secondary" type="submit">{collection.isVisible ? "Hide" : "Show"}</button></form><ConfirmForm action={deleteCollectionAction} message={`Delete “${collection.title}”? Poems remain intact, but will no longer belong to this collection.`}><input type="hidden" name="id" value={collection.id} /><button className="button secondary danger-outline" type="submit">Delete</button></ConfirmForm></div></article>)}</div> : <p className="field-hint">No collections yet. Create one above, then assign it while editing a piece.</p>}</section>
  </AdminShell>;
}
