import { redirect } from "next/navigation";
import { loginAction } from "@/app/admin/actions";
import { currentAdmin } from "@/lib/auth";
import { getSiteBranding } from "@/lib/branding";

export const dynamic = "force-dynamic";

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentAdmin()) redirect("/admin");
  const [query, branding] = await Promise.all([searchParams, getSiteBranding()]);
  return <main className="login-wrap"><section className="login-card" aria-labelledby="login-title"><p className="eyebrow">{branding.siteName}</p><h1 id="login-title">Sign in</h1><p>Administrator access · password and authenticator code</p>
    {query.error ? <p className="form-error" role="alert">Those sign-in details could not be verified. Check your entries and try again.</p> : null}
    <form className="form-stack" action={loginAction}>
      <div className="field"><label htmlFor="email">Username or email</label><input id="email" name="email" type="text" autoCapitalize="none" spellCheck={false} autoComplete="username" required maxLength={254} /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      <div className="field"><label htmlFor="code">Authenticator code</label><input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required /><span className="field-hint">Enter the current six-digit code from your authenticator app.</span></div>
      <div>
        <label><input type="checkbox" name="remember" value="30" /> Stay signed in for 30 days</label>
        <p className="field-hint">Leave unchecked for 7 days. Use only on a trusted device.</p>
      </div>
      <button className="button" type="submit">Sign in securely</button>
    </form>
  </section></main>;
}
