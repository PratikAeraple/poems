import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getSiteBranding } from "@/lib/branding";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const branding = await getSiteBranding();
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">A note from the author</p><h1>About</h1><p>{branding.biography}</p></header><section className="panel"><h3>{branding.siteName}</h3><p>{branding.tagline}</p></section></main><SiteFooter /></div>;
}
