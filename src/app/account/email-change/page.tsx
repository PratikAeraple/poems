import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { CompleteEmailChange } from "../account-forms";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default function EmailChangePage() {
  return <div className="shell"><SiteHeader /><main className="account-page"><p className="eyebrow">Reader account</p><h1>Confirm your email.</h1><p>The one-time link is valid for 30 minutes. Confirming signs out other reader sessions.</p><CompleteEmailChange /></main><SiteFooter /></div>;
}
