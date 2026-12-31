import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getSiteBranding } from "@/lib/branding";

export const dynamic = "force-dynamic";

export default async function CopyrightPage() {
  const branding = await getSiteBranding();
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">Copyright</p><h1>Words remain their author’s.</h1><p>Original writing published here is attributed to {branding.authorName}.</p></header><section className="panel prose-panel"><h3>Sharing</h3><p>You may share a link to a published page. Please do not reproduce or redistribute the writing without permission, except where permitted by applicable law.</p><h3>Protection</h3><p>Browser-level copying and printing deterrents may be used on protected writing. They cannot prevent screenshots or guarantee that publicly delivered content will not be copied.</p></section></main><SiteFooter /></div>;
}
