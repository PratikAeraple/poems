import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

export function SiteHeader() {
  return <header className="site-header">
    <Link className="brand" href="/">Words by Pratik<small>Pratik Aeraple</small></Link>
    <nav className="nav" aria-label="Main navigation">
      <Link href="/poems">Poems</Link><Link href="/collections">Collections</Link><Link href="/about">About</Link>
    </nav>
    <div className="nav-actions"><ThemeToggle /></div>
  </header>;
}
