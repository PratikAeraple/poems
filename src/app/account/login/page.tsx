import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { AccountForm } from "../account-forms";
import Link from "next/link";
import { ReaderGoogleSignIn } from "@/components/reader-google-sign-in";

export const dynamic = "force-dynamic";
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ google?: string; password?: string }> }) {
  const { google, password } = await searchParams;
  const googleMessage = google === "use_password" ? "An account already uses that email. Sign in with its password first; accounts are not linked automatically." : google === "cancelled" ? "Google sign-in was cancelled." : google ? "Google sign-in could not be completed. Please try again or use your reader password." : "";
  return <div className="shell"><SiteHeader /><main className="account-page"><p className="eyebrow">Reader account</p><h1>Welcome back.</h1><p>Sign in to see the poems you have saved.</p>{password === "changed" ? <p className="account-feedback" role="status">Your password was changed. Sign in with the new password.</p> : null}{googleMessage ? <p className="account-feedback" role="status">{googleMessage}</p> : null}<AccountForm mode="login" emailEnabled={false} /><ReaderGoogleSignIn /><p><Link href="/account/reset">Forgot your password?</Link></p></main><SiteFooter /></div>;
}
