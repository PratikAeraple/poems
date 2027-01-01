import Link from "next/link";
import { Menu } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSiteBranding } from "@/lib/branding";

export async function SiteHeader() {
  const branding = await getSiteBranding();
  return <header className="site-header">
    <Link className="brand" href="/">{branding.siteName}<small>{branding.authorName}</small></Link>
    <nav className="nav" aria-label="Main navigation">
      <Link href="/poems">Poems</Link><Link href="/collections">Collections</Link><Link href="/categories">Categories</Link><Link href="/tags">Tags</Link><Link href="/about">About</Link><Link href="/guestbook">Guestbook</Link><Link href="/saved">Saved</Link><Link href="/search">Search</Link><Link href="/account/login">Reader account</Link>
    </nav>
    <div className="nav-actions"><ThemeToggle /><details className="mobile-menu"><summary aria-label="Open navigation"><Menu aria-hidden /></summary><nav className="mobile-menu-panel" aria-label="Mobile navigation"><Link href="/poems">Poems</Link><Link href="/collections">Collections</Link><Link href="/categories">Categories</Link><Link href="/tags">Tags</Link><Link href="/about">About</Link><Link href="/guestbook">Guestbook</Link><Link href="/saved">Saved</Link><Link href="/search">Search</Link><Link href="/account/login">Reader account</Link></nav></details></div>
  </header>;
}
