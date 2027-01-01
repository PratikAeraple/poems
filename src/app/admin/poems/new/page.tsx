import Link from "next/link";
import { savePoemAction } from "@/app/admin/actions";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { WritingEditor } from "@/components/writing-editor";
import { getSiteBranding } from "@/lib/branding";
import { PoemTaxonomyPicker } from "@/components/poem-taxonomy-picker";

export const dynamic = "force-dynamic";
export default async function NewPoem({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const [collections, categories, tags, branding, mediaAssets] = await Promise.all([db.collection.findMany({ orderBy: [{ sortOrder: "asc" }, { title: "asc" }] }), db.category.findMany({ orderBy: { title: "asc" } }), db.tag.findMany({ orderBy: { title: "asc" } }), getSiteBranding(), db.mediaAsset.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, originalName: true, altText: true, caption: true, isPublic: true } })]);
  return <AdminShell title="New writing" admin={admin}><div className="admin-page-title"><div><p className="eyebrow">Writing room</p><h2>Begin a new piece</h2><p>Your work is private until you publish it.</p></div><Link className="button secondary" href="/admin/poems">Cancel</Link></div>
    {query.error ? <p className="form-error" role="alert">{query.error === "slug" ? "That web address is already in use." : query.error === "collection" ? "One of the selected collections is no longer available. Refresh and try again." : query.error === "schedule" ? "Choose a future publication time." : query.error === "media" ? "Make each inserted image public in the media library before publishing or scheduling this writing." : "Please review the title, address, language, and writing."}</p> : null}
    <section className="panel editor-panel"><form className="form-stack" action={savePoemAction}>
      <div className="form-row"><div className="field"><label htmlFor="title">Title</label><input id="title" name="title" maxLength={180} required /></div><div className="field"><label htmlFor="slug">Web address</label><input id="slug" name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="a-quiet-morning" required /><span className="field-hint">Lowercase letters, numbers, and hyphens.</span></div></div>
      <div className="form-row"><div className="field"><label htmlFor="language">Language</label><select id="language" name="language" defaultValue="en"><option value="en">English</option><option value="hi">Hindi</option><option value="mr">Marathi</option><option value="pa">Punjabi · Gurmukhi</option><option value="ur">Urdu</option><option value="hinglish">Hinglish</option><option value="other">Other Unicode language</option></select></div><div className="field"><label htmlFor="writingType">Writing type</label><select id="writingType" name="writingType" defaultValue="poem"><option value="poem">Poem</option><option value="shayari">Shayari</option><option value="thought">Thought</option><option value="letter">Letter</option><option value="story">Story</option><option value="quote">Quote</option><option value="other">Other</option></select></div></div>
      <WritingEditor authorName={branding.authorName} mediaAssets={mediaAssets.map((asset) => ({ id: asset.id, name: asset.originalName, altText: asset.altText, caption: asset.caption, isPublic: asset.isPublic }))} />
      <div className="field"><label htmlFor="excerpt">Short excerpt <span className="field-hint">(optional, up to 320 characters)</span></label><textarea id="excerpt" name="excerpt" maxLength={320} rows={3} /></div>
      <div className="field"><label htmlFor="scheduledAt">Publish later · Toronto time</label><input id="scheduledAt" name="scheduledAt" type="datetime-local" /><span className="field-hint">Choose a future time to enable the Schedule button. Scheduled pieces stay private until released.</span></div>
      <fieldset className="field collection-picker"><legend>Collections</legend>{collections.length ? collections.map((collection) => <label className="check-row" key={collection.id}><input type="checkbox" name="collectionIds" value={collection.id} />{collection.title}{!collection.isVisible ? <span className="field-hint">Hidden</span> : null}</label>) : <span className="field-hint">Create a collection first to group this writing.</span>}</fieldset>
      <PoemTaxonomyPicker categories={categories} tags={tags} />
      <div className="editor-actions"><button className="button secondary" name="intent" value="draft">Save draft</button><button className="button secondary" name="intent" value="schedule">Schedule</button><button className="button" name="intent" value="publish">Publish now</button></div>
    </form></section>
  </AdminShell>;
}
