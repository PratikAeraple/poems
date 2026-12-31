import Link from "next/link";
import { BookOpen, LayoutDashboard, PenLine, LogOut, Library } from "lucide-react";
import { logoutAction as signOut } from "@/app/admin/actions";
import { ThemeToggle } from "@/components/theme-toggle";

type AdminIdentity = { id: string; email: string; displayName: string };
export function AdminShell({ title, admin, children }: { title: string; admin: AdminIdentity; children: React.ReactNode }) {
  return <div className="admin-layout"><aside className="admin-sidebar"><Link className="brand" href="/admin">Words by Pratik<small>Writing room</small></Link><div className="side-label">Workspace</div><nav className="side-nav" aria-label="Administrator navigation"><Link href="/admin" aria-label="Overview"><LayoutDashboard aria-hidden /><span>Overview</span></Link><Link href="/admin/poems" aria-label="Poems and writing"><BookOpen aria-hidden /><span>Poems & writing</span></Link><Link href="/admin/poems/new" aria-label="Write a poem"><PenLine aria-hidden /><span>Write new</span></Link><Link href="/admin/collections" aria-label="Manage collections"><Library aria-hidden /><span>Collections</span></Link></nav><div className="admin-sidebar-bottom"><div className="side-label">Account</div><div className="admin-user"><span className="avatar" aria-hidden>{admin.displayName.trim().split(/\s+/).map((x) => x[0]).join("").slice(0, 2).toUpperCase()}</span><span className="admin-user-name">{admin.displayName}<small>Administrator</small></span></div><form action={signOut}><button className="side-nav-button" type="submit"><LogOut aria-hidden /><span>Sign out</span></button></form></div></aside>
    <main className="admin-main"><header className="admin-header"><div><span className="header-eyebrow">Words by Pratik</span><h1>{title}</h1></div><div className="admin-header-actions"><span className="status-pill"><span className="status-dot" />Private workspace</span><ThemeToggle /></div></header><div className="admin-content">{children}</div></main>
    <nav className="mobile-admin-nav" aria-label="Administrator navigation"><Link href="/admin"><LayoutDashboard aria-hidden />Overview</Link><Link href="/admin/poems"><BookOpen aria-hidden />Writing</Link><Link href="/admin/poems/new"><PenLine aria-hidden />New</Link></nav>
  </div>;
}
