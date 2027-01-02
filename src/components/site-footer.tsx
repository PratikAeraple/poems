import { getSiteBranding } from "@/lib/branding";

export async function SiteFooter() {
  const branding = await getSiteBranding();
  return <footer className="site-footer"><span>© {branding.authorName}. {branding.copyrightText}</span>{branding.socialLinks.length ? <nav className="footer-links" aria-label="Social links">{branding.socialLinks.map((link) => <a key={`${link.label}:${link.url}`} href={link.url} target="_blank" rel="noopener noreferrer">{link.label}<span className="sr-only"> (opens in a new tab)</span></a>)}</nav> : null}<nav className="footer-links" aria-label="Footer"><a href="/privacy">Privacy</a><a href="/privacy-requests">Privacy requests</a><a href="/privacy#analytics-preferences">Analytics preferences</a><a href="/copyright">Copyright</a></nav></footer>;
}
