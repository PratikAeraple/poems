import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function CollectionsPage() {
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">Gathered writing</p><h1>Collections</h1><p>Collections will take shape as the writing library grows.</p></header><section className="panel"><h3>No collections have been published.</h3><p>There is no sample content here. Published collections will appear when they are created and made visible.</p></section></main><SiteFooter /></div>;
}
