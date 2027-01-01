import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { ConfirmForm } from "@/components/confirm-form";
import { createCategoryAction, deleteCategoryAction, setCategoryVisibilityAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ error?: string; created?: string }> }) {
  const [admin, query] = await Promise.all([requireAdmin(), searchParams]);
  const categories = await db.category.findMany({ orderBy: [{ title: "asc" }, { id: "asc" }], include: { poemLinks: { where: { poem: { status: "PUBLISHED", visibility: "PUBLIC", publishedAt: { lte: new Date() } } } } } });
  return <AdminShell title="Categories" admin={admin}><div className="admin-page-title"><div><p className="eyebrow">Content organization</p><h2>Categories</h2><p>Give public writing broad topics readers can browse. Hidden categories stay out of public filters and pages.</p></div><Link className="button secondary" href="/admin/poems/new">Write a piece</Link></div>
    {query.error ? <p className="form-error" role="alert">{query.error === "slug" ? "That category address is already in use." : "Check the category name, address, and description."}</p> : null}{query.created ? <p className="notice" role="status">Category created: {query.created}</p> : null}
    <section className="panel"><h3>Create a category</h3><form className="form-stack" action={createCategoryAction}><div className="form-row"><label>Name<input name="title" required maxLength={120} /></label><label>Web address<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={120} /></label></div><label>Description<textarea name="description" maxLength={2000} rows={3} /></label><button className="button" type="submit">Create category</button></form></section>
    <section className="panel"><h3>All categories</h3>{categories.length ? <div className="collection-admin-list">{categories.map((category) => <article className="collection-admin-row" key={category.id}><div><h4>{category.title}</h4><p>/{category.slug} · {category.poemLinks.length} public published pieces</p><p>{category.description || "No description yet."}</p></div><div className="collection-admin-actions"><span className={`badge ${category.isVisible ? "badge-published" : "badge-archived"}`}>{category.isVisible ? "Visible" : "Hidden"}</span><form action={setCategoryVisibilityAction}><input type="hidden" name="id" value={category.id} /><input type="hidden" name="visible" value={String(!category.isVisible)} /><button className="button secondary" type="submit">{category.isVisible ? "Hide" : "Show"}</button></form><ConfirmForm action={deleteCategoryAction} message={`Delete “${category.title}”? Poems remain intact and lose this category.`}><input type="hidden" name="id" value={category.id} /><button className="button secondary danger-outline" type="submit">Delete</button></ConfirmForm></div></article>)}</div> : <p className="field-hint">No categories yet. Create one, then assign it while writing or editing a poem.</p>}</section>
  </AdminShell>;
}
