import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function AboutPage() {
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">A note from the author</p><h1>About</h1><p>This is a personal writing space by Pratik Aeraple. The words here are shared in their own time, and kept as they were written.</p></header><section className="panel"><h3>Words by Pratik</h3><p>Some things are easier to write than to say.</p></section></main><SiteFooter /></div>;
}
