import Link from "next/link";
import { moderatePoemCommentAction } from "@/app/admin/actions";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const statuses = ["PENDING", "APPROVED", "REJECTED", "SPAM"] as const;

export default async function CommentsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; updated?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const status = statuses.includes(query.status as typeof statuses[number]) ? query.status as typeof statuses[number] : "PENDING";
  const page = Math.max(1, Math.min(10_000, Number.parseInt(query.page ?? "1", 10) || 1));
  const [comments, count] = await Promise.all([
    db.poemComment.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: 50, skip: (page - 1) * 50, include: { poem: { select: { title: true, slug: true } }, parent: { select: { id: true, displayName: true, body: true } }, moderatedBy: { select: { displayName: true } } } }),
    db.poemComment.count({ where: { status } }),
  ]);
  const fmt = (date: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(date);
  return <AdminShell title="Reader comments" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Audience</p><h2>Reader comments</h2><p>New comments stay hidden until an administrator approves them. Reader email addresses are not collected.</p></div></div>
    {query.updated ? <p className="notice" role="status">Comment moderation updated.</p> : null}
    {query.error ? <p className="form-error" role="alert">The comment action could not be completed. Refresh and try again.</p> : null}
    <nav className="comment-status-tabs" aria-label="Comment status">{statuses.map((item) => <Link className={status === item ? "is-active" : ""} href={`/admin/comments?status=${item}`} key={item}>{item.toLowerCase()}</Link>)}</nav>
    {comments.length ? <section className="comment-moderation-list">{comments.map((comment) => <article className="panel comment-moderation-item" key={comment.id}><header><div><strong>{comment.displayName}</strong><span>{fmt(comment.createdAt)} · <Link href={`/poems/${comment.poem.slug}`} target="_blank">{comment.poem.title}</Link></span></div><span className={`badge badge-${comment.status.toLowerCase()}`}>{comment.status.toLowerCase()}</span></header>{comment.parent ? <p className="field-hint">Reply to {comment.parent.displayName}: “{comment.parent.body.slice(0, 160)}{comment.parent.body.length > 160 ? "…" : ""}”</p> : null}<p className="comment-moderation-body">{comment.body}</p>{comment.moderatedAt ? <p className="field-hint">Reviewed {fmt(comment.moderatedAt)}{comment.moderatedBy ? ` by ${comment.moderatedBy.displayName}` : ""}.</p> : null}<div className="comment-moderation-actions">{comment.status !== "APPROVED" ? <form action={moderatePoemCommentAction}><input type="hidden" name="id" value={comment.id} /><button className="button secondary" name="status" value="APPROVED">Approve</button></form> : null}{comment.status !== "REJECTED" ? <form action={moderatePoemCommentAction}><input type="hidden" name="id" value={comment.id} /><button className="button secondary" name="status" value="REJECTED">Reject</button></form> : null}{comment.status !== "SPAM" ? <form action={moderatePoemCommentAction}><input type="hidden" name="id" value={comment.id} /><button className="button danger-outline" name="status" value="SPAM">Mark as spam</button></form> : null}</div></article>)}</section> : <section className="panel-empty"><h3>No {status.toLowerCase()} comments</h3><p>Reader submissions matching this status will appear here.</p></section>}
    <nav className="analytics-pagination" aria-label="Comment pages"><span>{count} {status.toLowerCase()} comments · showing up to 50</span>{page > 1 ? <Link className="button secondary" href={`/admin/comments?status=${status}&page=${page - 1}`}>Previous</Link> : null}{page * 50 < count ? <Link className="button secondary" href={`/admin/comments?status=${status}&page=${page + 1}`}>Next</Link> : null}</nav>
  </AdminShell>;
}
