import Link from "next/link";
import { LogOut } from "lucide-react";
import { AdminSidebarNavigation, MobileAdminNavigation } from "@/components/admin-navigation";
import { logoutAction as signOut } from "@/app/admin/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { AdminGlobalSearch } from "@/components/admin-global-search";
import { getSiteBranding } from "@/lib/branding";
import { db } from "@/lib/db";
import { AdminNotifications } from "@/components/admin-notifications";

type AdminIdentity = { id: string; email: string; displayName: string; role: "OWNER" | "DEVELOPER" };
export async function AdminShell({ title, admin, children }: { title: string; admin: AdminIdentity; children: React.ReactNode }) {
  const [branding, unreadCount, notices] = await Promise.all([
    getSiteBranding(),
    db.adminNotification.count({ where: { adminId: admin.id, readAt: null, kind: { not: "pending_guestbook" } } }),
    db.adminNotification.findMany({ where: { adminId: admin.id, readAt: null, kind: { not: "pending_guestbook" } }, orderBy: { createdAt: "desc" }, take: 8, select: { id: true, title: true, href: true, createdAt: true } }),
  ]);
  return <div className="admin-layout"><aside className="admin-sidebar"><Link className="brand" href="/admin">{branding.siteName}<small>Writing room</small></Link><div className="side-label">Workspace</div><AdminSidebarNavigation /><div className="admin-sidebar-bottom"><div className="side-label">Account</div><div className="admin-user"><span className="avatar" aria-hidden>{admin.displayName.trim().split(/\s+/).map((x) => x[0]).join("").slice(0, 2).toUpperCase()}</span><span className="admin-user-name">{admin.displayName}<small>{admin.role === "DEVELOPER" ? "Developer / Super Admin" : "Owner"}</small></span></div><form action={signOut}><button className="side-nav-button" type="submit"><LogOut aria-hidden /><span>Sign out</span></button></form></div></aside>
    <main className="admin-main"><header className="admin-header"><div><span className="header-eyebrow">{branding.siteName}</span><h1>{title}</h1></div><div className="admin-header-actions"><AdminGlobalSearch /><AdminNotifications notices={notices} unreadCount={unreadCount} /><span className="status-pill" aria-label={`Signed in as ${admin.role === "DEVELOPER" ? "Developer / Super Admin" : "Owner"}`}><span className="status-dot" />{admin.role === "DEVELOPER" ? "Developer / Super Admin" : "Owner"}</span><ThemeToggle /></div></header><div className="admin-content">{children}</div></main>
    <MobileAdminNavigation />
  </div>;
}
