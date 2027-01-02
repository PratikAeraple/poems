"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BookOpen, Download, Image as ImageIcon, LayoutDashboard, Library, MapPin, MessageCircle, MoreHorizontal, PenLine, ScrollText, Shield, Smartphone, Users } from "lucide-react";

const workspace = [
  ["/admin", "Overview", LayoutDashboard], ["/admin/poems", "Poems & writing", BookOpen], ["/admin/poems/new", "Write new", PenLine],
  ["/admin/collections", "Collections", Library], ["/admin/media", "Media library", ImageIcon], ["/admin/users", "Administrators", Users],
  ["/admin/comments", "Comments", MessageCircle], ["/admin/messages", "Private inbox", MessageCircle], ["/admin/privacy-requests", "Privacy requests", Shield],
  ["/admin/activity", "Activity log", ScrollText], ["/admin/system/health", "System health", Activity], ["/admin/system/backups", "Backup status", Shield],
  ["/admin/settings", "Website settings", LayoutDashboard], ["/admin/settings/content-protection", "Content protection", Shield],
  ["/admin/publishing/exports", "Author exports", Download], ["/admin/publishing/cards", "Poetry cards", ImageIcon], ["/admin/publishing/books", "Book manuscripts", BookOpen],
] as const;
const analytics = [
  ["/admin/analytics", "Overview", Activity], ["/admin/analytics/live", "Live visitors", Activity], ["/admin/analytics/visitors", "All visitors", Users],
  ["/admin/analytics/sessions", "Sessions", ScrollText], ["/admin/analytics/pages", "Pages", LayoutDashboard], ["/admin/analytics/poems", "Poems", BookOpen],
  ["/admin/analytics/geography", "Geography", MapPin], ["/admin/analytics/devices", "Devices and browsers", Smartphone], ["/admin/analytics/sources", "Traffic sources", Activity],
  ["/admin/analytics/reading", "Reading behaviour", BookOpen], ["/admin/analytics/engagement", "Engagement", Activity], ["/admin/analytics/retention", "Returning visitors", Users],
  ["/admin/analytics/heatmap", "Activity heatmap", Activity], ["/admin/analytics/reports", "Reports", ScrollText], ["/admin/analytics/settings", "Analytics settings", LayoutDashboard],
] as const;
type Item = (typeof workspace)[number];
function AdminLink({ item, pathname }: { item: Item | (typeof analytics)[number]; pathname: string }) {
  const [href, label, Icon] = item;
  const active = href === "/admin" || href === "/admin/analytics" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return <Link href={href} aria-current={active ? "page" : undefined} aria-label={label}><Icon aria-hidden="true" /><span>{label}</span></Link>;
}
export function AdminSidebarNavigation() {
  const pathname = usePathname();
  return <nav className="side-nav" aria-label="Administrator navigation">{workspace.map((item) => <AdminLink key={item[0]} item={item} pathname={pathname} />)}<div className="side-label analytics-side-label">Analytics</div>{analytics.map((item) => <AdminLink key={item[0]} item={item} pathname={pathname} />)}</nav>;
}
export function MobileAdminNavigation() {
  const pathname = usePathname();
  const mobileItems = [workspace[0], analytics[0], workspace[1]] as const;
  return <nav className="mobile-admin-nav" aria-label="Administrator navigation">{mobileItems.map((item) => <AdminLink key={item[0]} item={item} pathname={pathname} />)}<details className="mobile-admin-more"><summary aria-label="More administrator pages"><MoreHorizontal aria-hidden="true" /><span>More</span></summary><div className="mobile-admin-more-menu">{[...workspace.slice(2), ...analytics].map((item) => <AdminLink key={item[0]} item={item} pathname={pathname} />)}</div></details></nav>;
}
