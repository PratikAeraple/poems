import Link from "next/link";
import { moderateGuestbookEntryAction } from "@/app/admin/actions";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const statuses = ["PENDING", "APPROVED", "REJECTED", "SPAM"] as const;

export default async function GuestbookAdminPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; updated?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const status = statuses.includes(query.status as typeof statuses[number]) ? query.status as typeof statuses[number] : "PENDING";
  const page = Math.max(1, Math.min(10_000, Number.parseInt(query.page ?? "1", 10) || 1));
  const [entries, count] = await Promise.all([
    db.guestbookEntry.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: 50, skip: (page - 1) * 50, include: { moderatedBy: { select: { displayName: true } } } }),
    db.guestbookEntry.count({ where: { status } }),
  ]);
  const fmt = (date: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(date);
  return <AdminShell title="Guestbook" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Audience</p><h2>Guestbook</h2><p>Entries are hidden until approved. Private entries remain visible only here and are never placed on the public page.</p></div></div>
    {query.updated ? <p className="notice" role="status">Guestbook moderation updated.</p> : null}
    {query.error ? <p className="form-error" role="alert">The guestbook action could not be completed. Refresh and try again.</p> : null}
    <nav className="comment-status-tabs" aria-label="Guestbook status">{statuses.map((item) => <Link className={status === item ? "is-active" : ""} href={`/admin/guestbook?status=${item}`} key={item}>{item.toLowerCase()}</Link>)}</nav>
    {entries.length ? <section className="comment-moderation-list">{entries.map((entry) => <article className="panel comment-moderation-item" key={entry.id}>
      <header><div><strong>{entry.displayName}</strong><span>{fmt(entry.createdAt)} · {entry.visibility.toLowerCase()} · after approval</span></div><span className={`badge badge-${entry.status.toLowerCase()}`}>{entry.status.toLowerCase()}</span></header>
      {entry.favouritePoem ? <p><strong>Favourite poem:</strong> {entry.favouritePoem}</p> : null}
      <p className="comment-moderation-body">{entry.body}</p>
      {entry.moderatedAt ? <p className="field-hint">Reviewed {fmt(entry.moderatedAt)}{entry.moderatedBy ? ` by ${entry.moderatedBy.displayName}` : ""}.</p> : null}
      <div className="comment-moderation-actions">{entry.status !== "APPROVED" ? <form action={moderateGuestbookEntryAction}><input type="hidden" name="id" value={entry.id} /><button className="button secondary" name="status" value="APPROVED">Approve</button></form> : null}{entry.status !== "REJECTED" ? <form action={moderateGuestbookEntryAction}><input type="hidden" name="id" value={entry.id} /><button className="button secondary" name="status" value="REJECTED">Reject</button></form> : null}{entry.status !== "SPAM" ? <form action={moderateGuestbookEntryAction}><input type="hidden" name="id" value={entry.id} /><button className="button danger-outline" name="status" value="SPAM">Mark as spam</button></form> : null}</div>
    </article>)}</section> : <section className="panel-empty"><h3>No {status.toLowerCase()} entries</h3><p>New guestbook submissions appear here until reviewed.</p></section>}
    <nav className="analytics-pagination" aria-label="Guestbook pages"><span>{count} {status.toLowerCase()} entries · showing up to 50</span>{page > 1 ? <Link className="button secondary" href={`/admin/guestbook?status=${status}&page=${page - 1}`}>Previous</Link> : null}{page * 50 < count ? <Link className="button secondary" href={`/admin/guestbook?status=${status}&page=${page + 1}`}>Next</Link> : null}</nav>
  </AdminShell>;
}
