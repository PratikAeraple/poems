import { getSiteBranding } from "@/lib/branding";

export async function SiteFooter() {
  const branding = await getSiteBranding();
  return <footer className="site-footer"><span>© {branding.authorName}. {branding.copyrightText}</span><nav className="footer-links" aria-label="Footer"><a href="/privacy">Privacy</a><a href="/copyright">Copyright</a></nav></footer>;
}
