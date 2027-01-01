import Link from "next/link";
import { deletePrivateMessageAction, setPrivateMessageStatusAction } from "@/app/admin/actions";
import { ConfirmForm } from "@/components/confirm-form";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const statuses = ["UNREAD", "READ", "ARCHIVED", "SPAM"] as const;
type StatusFilter = typeof statuses[number] | "ALL";

export default async function PrivateMessagesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string; updated?: string; deleted?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const status: StatusFilter = query.status === "ALL" || statuses.includes(query.status as typeof statuses[number]) ? query.status as StatusFilter : "UNREAD";
  const search = (query.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Math.min(10_000, Number.parseInt(query.page ?? "1", 10) || 1));
  const where = { ...(status === "ALL" ? {} : { status }), ...(search ? { OR: [{ displayName: { contains: search, mode: "insensitive" as const } }, { email: { contains: search, mode: "insensitive" as const } }, { subject: { contains: search, mode: "insensitive" as const } }] } : {}) };
  const [messages, count] = await Promise.all([
    db.privateMessage.findMany({ where, orderBy: { createdAt: "desc" }, take: 50, skip: (page - 1) * 50, select: { id: true, displayName: true, email: true, subject: true, body: true, status: true, createdAt: true, readAt: true, archivedAt: true } }),
    db.privateMessage.count({ where }),
  ]);
  const fmt = (date: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(date);
  const searchHref = (nextPage: number) => `/admin/messages?status=${status}&page=${nextPage}${search ? `&q=${encodeURIComponent(search)}` : ""}`;
  return <AdminShell title="Private messages" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Audience</p><h2>Private inbox</h2><p>Messages and email addresses are visible only to an authenticated administrator. Sending a message does not trigger an automatic reply.</p></div></div>
    {query.updated ? <p className="notice" role="status">Message status updated.</p> : null}{query.deleted ? <p className="notice" role="status">The message was permanently deleted.</p> : null}
    {query.error ? <p className="form-error" role="alert">That inbox action could not be completed. Refresh and try again.</p> : null}
    <nav className="comment-status-tabs" aria-label="Private message status">{["UNREAD", ...statuses.filter((item) => item !== "UNREAD"), "ALL"].map((item) => <Link className={status === item ? "is-active" : ""} href={`/admin/messages?status=${item}`} key={item}>{item.toLowerCase()}</Link>)}</nav>
    <form className="message-search" action="/admin/messages" method="get"><input type="hidden" name="status" value={status} /><label>Search private inbox<input name="q" maxLength={100} defaultValue={search} placeholder="Name, email, or subject" /></label><button className="button secondary">Search</button></form>
    {messages.length ? <section className="comment-moderation-list">{messages.map((message) => <article className="panel comment-moderation-item private-message-card" key={message.id}><header><div><strong>{message.subject}</strong><span>{message.displayName} · {fmt(message.createdAt)}</span></div><span className={`badge badge-${message.status.toLowerCase()}`}>{message.status.toLowerCase()}</span></header><p><a href={`mailto:${encodeURIComponent(message.email)}`}>{message.email}</a></p><p className="comment-moderation-body">{message.body}</p><div className="comment-moderation-actions">{message.status !== "READ" ? <form action={setPrivateMessageStatusAction}><input type="hidden" name="id" value={message.id} /><button className="button secondary" name="status" value="READ">Mark read</button></form> : null}{message.status !== "UNREAD" ? <form action={setPrivateMessageStatusAction}><input type="hidden" name="id" value={message.id} /><button className="button secondary" name="status" value="UNREAD">Mark unread</button></form> : null}{message.status !== "ARCHIVED" ? <form action={setPrivateMessageStatusAction}><input type="hidden" name="id" value={message.id} /><button className="button secondary" name="status" value="ARCHIVED">Archive</button></form> : null}{message.status !== "SPAM" ? <form action={setPrivateMessageStatusAction}><input type="hidden" name="id" value={message.id} /><button className="button danger-outline" name="status" value="SPAM">Mark spam</button></form> : null}<ConfirmForm action={deletePrivateMessageAction} message="Permanently delete this private message? This cannot be undone."><input type="hidden" name="id" value={message.id} /><button className="button danger-outline" type="submit">Delete permanently</button></ConfirmForm></div></article>)}</section> : <section className="panel-empty"><h3>No {status.toLowerCase()} messages</h3><p>Private messages are stored here for an administrator to review.</p></section>}
    <nav className="analytics-pagination" aria-label="Private inbox pages"><span>{count} matching messages · showing up to 50</span>{page > 1 ? <Link className="button secondary" href={searchHref(page - 1)}>Previous</Link> : null}{page * 50 < count ? <Link className="button secondary" href={searchHref(page + 1)}>Next</Link> : null}</nav>
  </AdminShell>;
}
