"use client";

import Link from "next/link";
import { Bell, Check } from "lucide-react";
import { markAdminNotificationsReadAction } from "@/app/admin/actions";

type Notice = { id: string; title: string; href: string; createdAt: Date };

export function AdminNotifications({ notices, unreadCount }: { notices: Notice[]; unreadCount: number }) {
  return <details className="admin-notifications">
    <summary><Bell aria-hidden="true" /><span>Notifications</span>{unreadCount > 0 ? <><span className="notification-count" aria-hidden="true">{unreadCount > 99 ? "99+" : unreadCount}</span><span className="sr-only">{unreadCount} unread notifications</span></> : null}</summary>
    <section className="admin-notification-popover" aria-label="Notifications">
      <header><strong>Notifications</strong>{unreadCount ? <form action={markAdminNotificationsReadAction}><input type="hidden" name="id" value="all" /><button className="text-link" type="submit">Mark all read</button></form> : null}</header>
      {notices.length ? <ul>{notices.map((notice) => <li key={notice.id}><div><Link href={notice.href}>{notice.title}</Link><time dateTime={notice.createdAt.toISOString()}>{new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(notice.createdAt)}</time></div><form action={markAdminNotificationsReadAction}><input type="hidden" name="id" value={notice.id} /><button type="submit" aria-label="Mark notification read"><Check aria-hidden="true" /></button></form></li>)}</ul> : <p className="analytics-empty">No new notifications.</p>}
    </section>
  </details>;
}
