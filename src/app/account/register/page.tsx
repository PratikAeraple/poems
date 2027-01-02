import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { AccountForm } from "../account-forms";
import { readerEmailConfigured } from "@/lib/reader-mail";
import { ReaderGoogleSignIn } from "@/components/reader-google-sign-in";

export const dynamic = "force-dynamic";
export default function RegisterPage() {
  return <div className="shell"><SiteHeader /><main className="account-page"><p className="eyebrow">Reader account</p><h1>Make room for words you love.</h1><p>Public writing remains open to everyone. A reader account lets you manage your profile and explicitly link your analytics preferences.</p><AccountForm mode="register" emailEnabled={readerEmailConfigured()} /><ReaderGoogleSignIn /></main><SiteFooter /></div>;
}
