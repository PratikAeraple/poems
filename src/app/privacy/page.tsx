import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function PrivacyPage() {
  return <div className="shell"><SiteHeader /><main><header className="page-intro"><p className="eyebrow">Privacy</p><h1>A quiet, private space.</h1><p>This initial release does not run reader analytics, advertising trackers, or account registration.</p></header><section className="panel prose-panel"><h3>What this site stores</h3><p>Published writing is stored by the site so it can be read. Administrator sign-in uses a necessary, secure session cookie. The site does not currently ask readers for personal information or create reader tracking identifiers.</p><h3>Administrator access</h3><p>Administrative pages require a password and authenticator code. Drafts and private writing are not included in public poem pages, search pages, or the public sitemap.</p><h3>Questions</h3><p>Privacy and contact workflows are not active yet. This notice will be updated before any optional visitor analytics or reader accounts are introduced.</p></section></main><SiteFooter /></div>;
}
