import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { VerifyReaderAccount } from "../account-forms";

export const dynamic = "force-dynamic";
export default function VerifyPage() {
  return <div className="shell"><SiteHeader /><main className="account-page"><p className="eyebrow">Email verification</p><h1>One last step.</h1><VerifyReaderAccount /></main><SiteFooter /></div>;
}
