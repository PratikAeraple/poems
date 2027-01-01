import { AdminShell } from "@/components/admin-shell";
import { ContentProtectionSettingsForm } from "@/components/content-protection-settings-form";
import { getContentProtection } from "@/lib/content-protection";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ContentProtectionSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const [admin, settings, query] = await Promise.all([requireAdmin(), getContentProtection(), searchParams]);
  return <AdminShell title="Content protection" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Copyright and reader experience</p><h2>Content protection</h2><p>Configure browser-supported deterrence for public poems. These controls cannot prevent operating-system screenshots or guarantee that delivered text cannot be extracted.</p></div></div>
    {query.saved ? <p className="notice" role="status">Content protection settings saved.</p> : null}
    {query.error ? <p className="form-error" role="alert">The settings could not be saved. Review the values and try again.</p> : null}
    <section className="panel editor-panel"><h3>Public poem policy</h3><p>Restrictions apply to protected public poem text only. They do not disable administrator editing, form controls, keyboard navigation, screen readers, or browser zoom.</p><ContentProtectionSettingsForm initial={settings} /></section>
  </AdminShell>;
}
