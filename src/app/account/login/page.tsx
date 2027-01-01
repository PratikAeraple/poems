import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { AccountForm } from "../account-forms";
import Link from "next/link";

export const dynamic = "force-dynamic";
export default function LoginPage() {
  return <div className="shell"><SiteHeader /><main className="account-page"><p className="eyebrow">Reader account</p><h1>Welcome back.</h1><p>Sign in to see the poems you have saved.</p><AccountForm mode="login" emailEnabled={false} /><p><Link href="/account/reset">Forgot your password?</Link></p></main><SiteFooter /></div>;
}
