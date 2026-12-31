import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { ConfirmForm } from "@/components/confirm-form";
import { setAdminActiveAction, setAdminRoleAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const messages: Record<string, string> = {
  invalid: "That administrator change was invalid.",
  self: "You cannot change your own account status or role here.",
  missing: "That administrator could not be found.",
  "last-owner": "The last active Owner cannot be disabled or demoted.",
};

export default async function AdministratorsPage({ searchParams }: { searchParams: Promise<{ error?: string; updated?: string }> }) {
  const [admin, administrators, query] = await Promise.all([
    requireAdmin(),
    db.admin.findMany({ orderBy: [{ createdAt: "asc" }, { email: "asc" }], select: { id: true, email: true, displayName: true, role: true, isActive: true, createdAt: true } }),
    searchParams,
  ]);
  return <AdminShell title="Administrators" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Account access</p><h2>Administrators</h2><p>Each administrator has an independent password, authenticator enrollment, and sessions.</p></div></div>
    {query.error && messages[query.error] ? <p className="form-error" role="alert">{messages[query.error]}</p> : null}
    {query.updated ? <p className="notice" role="status">Administrator {query.updated}.</p> : null}
    <section className="panel">
      <div className="panel-title-row"><h3>Administrator accounts</h3><span className="badge">{administrators.length} total</span></div>
      <div className="collection-admin-list">
        {administrators.map((entry) => <article className="collection-admin-row" key={entry.id}>
          <div className="admin-managed-identity">
            <h4>{entry.displayName}{entry.id === admin.id ? <span className="badge">You</span> : null}</h4>
            <p>{entry.email}</p>
            <p>{entry.role === "DEVELOPER" ? "Developer / Super Administrator" : "Owner"} · {entry.isActive ? "Active" : "Disabled"} · Added {new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(entry.createdAt)}</p>
          </div>
          <div className="collection-admin-actions">
            <form action={setAdminRoleAction} className="admin-role-form">
              <input type="hidden" name="id" value={entry.id} />
              <label className="sr-only" htmlFor={`role-${entry.id}`}>Role for {entry.displayName}</label>
              <select id={`role-${entry.id}`} name="role" defaultValue={entry.role} aria-label={`Role for ${entry.displayName}`} disabled={entry.id === admin.id}>
                <option value="OWNER">Owner</option><option value="DEVELOPER">Developer / Super Admin</option>
              </select>
              <button className="button secondary" type="submit" disabled={entry.id === admin.id}>Save role</button>
            </form>
            {entry.id !== admin.id ? <ConfirmForm action={setAdminActiveAction} message={entry.isActive ? `Disable ${entry.displayName}? Their active sessions will be revoked immediately.` : `Restore ${entry.displayName}'s administrator access?`}>
              <input type="hidden" name="id" value={entry.id} /><input type="hidden" name="active" value={String(!entry.isActive)} />
              <button className={`button secondary ${entry.isActive ? "danger-outline" : ""}`} type="submit">{entry.isActive ? "Disable" : "Restore"}</button>
            </ConfirmForm> : null}
          </div>
        </article>)}
      </div>
    </section>
    <section className="panel">
      <h3>Add an administrator</h3>
      <p>The interactive host command creates the account, generates its one-time authenticator QR, and verifies the first code before saving. It does not display or alter another administrator’s credentials.</p>
      <pre className="command-block"><code>sudo docker exec -it poems-app npm run admin:create</code></pre>
      <p className="field-hint">The new administrator must set their own password and enroll their own authenticator. <Link className="text-link" href="/admin">Return to overview</Link></p>
    </section>
  </AdminShell>;
}
