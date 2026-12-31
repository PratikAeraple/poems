import Link from "next/link";
import { Menu } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

export function SiteHeader() {
  return <header className="site-header">
    <Link className="brand" href="/">Words by Pratik<small>Pratik Aeraple</small></Link>
    <nav className="nav" aria-label="Main navigation">
      <Link href="/poems">Poems</Link><Link href="/collections">Collections</Link><Link href="/about">About</Link><Link href="/search">Search</Link>
    </nav>
    <div className="nav-actions"><ThemeToggle /><details className="mobile-menu"><summary aria-label="Open navigation"><Menu aria-hidden /></summary><nav className="mobile-menu-panel" aria-label="Mobile navigation"><Link href="/poems">Poems</Link><Link href="/collections">Collections</Link><Link href="/about">About</Link><Link href="/search">Search</Link></nav></details></div>
  </header>;
}
