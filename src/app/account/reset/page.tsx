import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CompletePasswordReset, PasswordResetRequest } from "../account-forms";

export const dynamic = "force-dynamic";
export default function ResetPage({ searchParams }: { searchParams: Promise<{ complete?: string }> }) {
  return <Page searchParams={searchParams} />;
}
async function Page({ searchParams }: { searchParams: Promise<{ complete?: string }> }) {
  const params = await searchParams;
  return <div className="shell"><SiteHeader /><main className="account-page"><p className="eyebrow">Reader account</p><h1>Account recovery.</h1>{params.complete === "1" ? <CompletePasswordReset /> : <><p>Enter the email address used for your reader account. Instructions are sent only when email delivery is configured.</p><PasswordResetRequest /></>}</main><SiteFooter /></div>;
}
