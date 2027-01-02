import { AdminShell } from "@/components/admin-shell";
import { updateBrandingAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { formatSocialLinks, getSiteBranding } from "@/lib/branding";
import { getSiteAppearance } from "@/lib/appearance";
import { AppearanceEditor } from "@/components/appearance-editor";
import { AdminEmailNotificationPreference } from "@/components/admin-email-notification-preference";
import { db } from "@/lib/db";
import { readerEmailConfigured } from "@/lib/reader-mail";

export const dynamic = "force-dynamic";

export default async function AppearanceSettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; appearanceError?: string; appearanceSaved?: string }> }) {
  const [admin, branding, appearance, query] = await Promise.all([requireAdmin(), getSiteBranding(), getSiteAppearance(), searchParams]);
  const notificationPreference = await db.admin.findUnique({ where: { id: admin.id }, select: { emailNotificationsEnabled: true } });
  const emailDeliveryAvailable = readerEmailConfigured();
  return <AdminShell title="Website settings" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Appearance and identity</p><h2>Website branding</h2><p>These values appear on public pages and in the reader-facing copyright line.</p></div></div>
    {query.error ? <p className="form-error" role="alert">Review the fields and try again.</p> : null}
    {query.saved ? <p className="notice" role="status">Branding saved. Public page headers, footers, and metadata now use these values.</p> : null}
    {query.appearanceError ? <p className="form-error" role="alert">The appearance settings were not saved. Check each color and selection.</p> : null}
    {query.appearanceSaved ? <p className="notice" role="status">Appearance saved. The selected palette and reading layout are now in use.</p> : null}
    <section className="panel editor-panel">
      <form action={updateBrandingAction} className="form-stack">
        <div className="field"><label htmlFor="siteName">Website name</label><input id="siteName" name="siteName" defaultValue={branding.siteName} maxLength={80} required /><span className="field-hint">For example, Words by Simran.</span></div>
        <div className="field"><label htmlFor="authorName">Published author</label><input id="authorName" name="authorName" defaultValue={branding.authorName} maxLength={120} required /></div>
        <div className="field"><label htmlFor="tagline">Tagline</label><input id="tagline" name="tagline" defaultValue={branding.tagline} maxLength={180} required /></div>
        <div className="field"><label htmlFor="introduction">Homepage introduction</label><textarea id="introduction" name="introduction" defaultValue={branding.introduction} maxLength={500} rows={3} required /></div>
        <div className="field"><label htmlFor="biography">About-page biography</label><textarea id="biography" name="biography" defaultValue={branding.biography} maxLength={5000} rows={5} /></div>
        <div className="field"><label htmlFor="copyrightText">Copyright notice</label><input id="copyrightText" name="copyrightText" defaultValue={branding.copyrightText} maxLength={250} required /></div>
        <div className="field"><label htmlFor="socialLinksText">Public social links</label><textarea id="socialLinksText" name="socialLinksText" defaultValue={formatSocialLinks(branding.socialLinks)} maxLength={16_640} rows={4} placeholder="Instagram | https://instagram.com/your-profile" /><span className="field-hint">One link per line as “Label | https://…”. Only HTTPS links are accepted; up to eight. Leave empty to hide the social-links section.</span></div>
        <button className="button" type="submit">Save website identity</button>
      </form>
    </section>
    <section className="panel appearance-settings-panel"><div className="panel-title-row"><div><h3>Theme and reading layout</h3><p>Preview both palettes, tune reading width, and choose a first-visit theme.</p></div></div><AppearanceEditor appearance={appearance} /></section>
    <AdminEmailNotificationPreference initialEnabled={notificationPreference?.emailNotificationsEnabled ?? false} deliveryAvailable={emailDeliveryAvailable} />
  </AdminShell>;
}
