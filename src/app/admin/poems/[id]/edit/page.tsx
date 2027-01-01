import Link from "next/link";
import { notFound } from "next/navigation";
import { updatePoemAction } from "@/app/admin/actions";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { torontoDateTimeInput } from "@/lib/time";
import { WritingEditor } from "@/components/writing-editor";
import { PoemProtectionOverrideForm } from "@/components/poem-protection-override-form";
import { getContentProtection, parsePoemProtectionOverride } from "@/lib/content-protection";
import { PoemEditConflictGuard } from "@/components/poem-edit-conflict-guard";
import { getSiteBranding } from "@/lib/branding";

export const dynamic = "force-dynamic";
export default async function EditPoem({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; protection?: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const [poem, query, collections, globalProtection, branding, mediaAssets] = await Promise.all([db.poem.findUnique({ where: { id }, include: { collectionLinks: true } }), searchParams, db.collection.findMany({ orderBy: [{ sortOrder: "asc" }, { title: "asc" }] }), getContentProtection(), getSiteBranding(), db.mediaAsset.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, originalName: true, altText: true, caption: true, isPublic: true } })]);
  if (!poem) notFound();
  const override = parsePoemProtectionOverride(poem.protectionOverride);
  return <AdminShell title="Edit writing" admin={admin}><div className="admin-page-title"><div><p className="eyebrow">Revision {poem.updatedAt.toISOString()}</p><h2>Edit “{poem.title}”</h2><p>Saving creates a new revision when the words change.</p></div><Link className="button secondary" href={`/admin/poems/${id}`}>Cancel</Link></div>
    {query.error ? <p className="form-error" role="alert">{query.error === "conflict" ? "This poem changed while you were editing. Your changes were not saved; reload and compare with the current version." : query.error === "slug" ? "That web address is already in use." : query.error === "collection" ? "One of the selected collections is no longer available. Refresh and try again." : query.error === "schedule" ? "Choose a future publication time." : query.error === "media" ? "Make each inserted image public in the media library before publishing or scheduling this writing." : "Please review the title, address, language, and writing."}</p> : null}
    {query.error === "protection" ? <p className="form-error" role="alert">The poem protection settings could not be saved. Refresh and try again.</p> : null}{query.protection === "saved" ? <p className="notice" role="status">Poem protection settings saved.</p> : null}
    <section className="panel editor-panel"><PoemEditConflictGuard poemId={poem.id} /><form id="poem-edit-form" className="form-stack" action={updatePoemAction}><input type="hidden" name="id" value={poem.id} /><input type="hidden" name="expectedUpdatedAt" value={poem.updatedAt.toISOString()} />
      <div className="form-row"><div className="field"><label htmlFor="title">Title</label><input id="title" name="title" defaultValue={poem.title} maxLength={180} required /></div><div className="field"><label htmlFor="slug">Web address</label><input id="slug" name="slug" defaultValue={poem.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></div></div>
      <div className="form-row"><div className="field"><label htmlFor="language">Language</label><select id="language" name="language" defaultValue={poem.language}><option value="en">English</option><option value="hi">Hindi</option><option value="mr">Marathi</option><option value="pa">Punjabi · Gurmukhi</option><option value="ur">Urdu</option><option value="hinglish">Hinglish</option><option value="other">Other Unicode language</option></select></div><div className="field"><label htmlFor="writingType">Writing type</label><select id="writingType" name="writingType" defaultValue={poem.writingType}><option value="poem">Poem</option><option value="shayari">Shayari</option><option value="thought">Thought</option><option value="letter">Letter</option><option value="story">Story</option><option value="quote">Quote</option><option value="other">Other</option></select></div></div>
      <WritingEditor initialText={poem.content} initialDocument={poem.contentJson} authorName={branding.authorName} recoveryKey={`edit:${poem.id}:${poem.updatedAt.getTime()}`} mediaAssets={mediaAssets.map((asset) => ({ id: asset.id, name: asset.originalName, altText: asset.altText, caption: asset.caption, isPublic: asset.isPublic }))} />
      <div className="field"><label htmlFor="excerpt">Short excerpt</label><textarea id="excerpt" name="excerpt" defaultValue={poem.excerpt ?? ""} maxLength={320} rows={3} /></div><div className="field"><label htmlFor="scheduledAt">Publish later · Toronto time</label><input id="scheduledAt" name="scheduledAt" type="datetime-local" defaultValue={torontoDateTimeInput(poem.scheduledAt)} /><span className="field-hint">Choose a future time to enable the Schedule button. Scheduled pieces remain private until released.</span></div><fieldset className="field collection-picker"><legend>Collections</legend>{collections.length ? collections.map((collection) => <label className="check-row" key={collection.id}><input type="checkbox" name="collectionIds" value={collection.id} defaultChecked={poem.collectionLinks.some((link) => link.collectionId === collection.id)} />{collection.title}{!collection.isVisible ? <span className="field-hint">Hidden</span> : null}</label>) : <span className="field-hint">Create a collection first to group this writing.</span>}</fieldset><div className="editor-actions"><button className="button secondary" name="intent" value="draft">Save draft</button><button className="button secondary" name="intent" value="schedule">Schedule</button><button className="button" name="intent" value="publish">Save and publish</button></div>
    </form></section>
    <section className="panel editor-panel"><h3>Copyright protection</h3><p>Choose the site-wide defaults or customize browser deterrence for this poem.</p><PoemProtectionOverrideForm id={poem.id} current={override.success ? override.data : null} global={globalProtection} /></section>
  </AdminShell>;
}
