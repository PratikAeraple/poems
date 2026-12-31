import { AdminShell } from "@/components/admin-shell";
import { updateBrandingAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { getSiteBranding } from "@/lib/branding";

export const dynamic = "force-dynamic";

export default async function AppearanceSettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const [admin, branding, query] = await Promise.all([requireAdmin(), getSiteBranding(), searchParams]);
  return <AdminShell title="Website settings" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Appearance and identity</p><h2>Website branding</h2><p>These values appear on public pages and in the reader-facing copyright line.</p></div></div>
    {query.error ? <p className="form-error" role="alert">Review the fields and try again.</p> : null}
    {query.saved ? <p className="notice" role="status">Branding saved. Public page headers, footers, and metadata now use these values.</p> : null}
    <section className="panel editor-panel">
      <form action={updateBrandingAction} className="form-stack">
        <div className="field"><label htmlFor="siteName">Website name</label><input id="siteName" name="siteName" defaultValue={branding.siteName} maxLength={80} required /><span className="field-hint">For example, Words by Simran.</span></div>
        <div className="field"><label htmlFor="authorName">Published author</label><input id="authorName" name="authorName" defaultValue={branding.authorName} maxLength={120} required /></div>
        <div className="field"><label htmlFor="tagline">Tagline</label><input id="tagline" name="tagline" defaultValue={branding.tagline} maxLength={180} required /></div>
        <div className="field"><label htmlFor="introduction">Homepage introduction</label><textarea id="introduction" name="introduction" defaultValue={branding.introduction} maxLength={500} rows={3} required /></div>
        <div className="field"><label htmlFor="biography">About-page biography</label><textarea id="biography" name="biography" defaultValue={branding.biography} maxLength={5000} rows={5} /></div>
        <div className="field"><label htmlFor="copyrightText">Copyright notice</label><input id="copyrightText" name="copyrightText" defaultValue={branding.copyrightText} maxLength={250} required /></div>
        <button className="button" type="submit">Save website identity</button>
      </form>
    </section>
  </AdminShell>;
}
