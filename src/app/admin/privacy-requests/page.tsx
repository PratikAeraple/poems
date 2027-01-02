import Link from "next/link";
import { setPrivacyRequestStatusAction } from "@/app/admin/actions";
import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const statuses = ["RECEIVED", "IDENTITY_CHECK", "IDENTITY_VERIFIED", "COMPLETED", "DECLINED"] as const;
const kinds = { ACCESS: "Access copy", CORRECTION: "Correction", DELETION: "Deletion" } as const;

export default async function PrivacyRequestsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; updated?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const status = statuses.includes(query.status as typeof statuses[number]) ? query.status as typeof statuses[number] : "RECEIVED";
  const page = Math.max(1, Math.min(10_000, Number.parseInt(query.page ?? "1", 10) || 1));
  const [requests, count] = await Promise.all([
    db.privacyRequest.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: 30, skip: (page - 1) * 30 }),
    db.privacyRequest.count({ where: { status } }),
  ]);
  const fmt = (date: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(date);
  const errors: Record<string, string> = { invalid: "The requested status change was invalid.", missing: "That request no longer exists.", "verify-first": "Move the request through identity review before verification or completion.", "invalid-transition": "Begin identity review before changing verification status.", closed: "Completed and declined requests cannot be changed." };
  return <AdminShell title="Privacy requests" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Privacy and audience</p><h2>Privacy requests</h2><p>Access, correction, and deletion requests are reviewed here. Verify identity through a separate trusted channel before disclosing data or performing a request. This queue records review status only; it does not itself export or delete visitor records.</p></div></div>
    {query.updated ? <p className="notice" role="status">Request review status updated.</p> : null}
    {query.error && errors[query.error] ? <p className="form-error" role="alert">{errors[query.error]}</p> : null}
    <nav className="comment-status-tabs" aria-label="Privacy request status">{statuses.map((item) => <Link className={status === item ? "is-active" : ""} href={`/admin/privacy-requests?status=${item}`} key={item}>{item.toLowerCase().replaceAll("_", " ")}</Link>)}</nav>
    {requests.length ? <section className="comment-moderation-list">{requests.map((item) => <article className="panel comment-moderation-item" key={item.id}>
      <header><div><strong>{kinds[item.kind]}</strong><span>{fmt(item.createdAt)} · reference {item.id}</span></div><span className={`badge badge-${item.status.toLowerCase()}`}>{item.status.toLowerCase().replaceAll("_", " ")}</span></header>
      <p><strong>Requester:</strong> {item.displayName} · <a href={`mailto:${encodeURIComponent(item.email)}`}>{item.email}</a></p>
      <p className="comment-moderation-body">{item.details}</p>
      <p className="field-help">Do not disclose or change account/analytics data based only on this submission. Complete only after identity and scope have been checked.</p>
      {item.status !== "COMPLETED" && item.status !== "DECLINED" ? <div className="comment-moderation-actions">
        {item.status === "RECEIVED" ? <form action={setPrivacyRequestStatusAction}><input type="hidden" name="id" value={item.id} /><button className="button secondary" name="status" value="IDENTITY_CHECK">Begin identity check</button></form> : null}
        {item.status === "IDENTITY_CHECK" ? <form action={setPrivacyRequestStatusAction}><input type="hidden" name="id" value={item.id} /><button className="button secondary" name="status" value="IDENTITY_VERIFIED">Mark identity verified</button></form> : null}
        {item.status === "IDENTITY_VERIFIED" ? <form action={setPrivacyRequestStatusAction}><input type="hidden" name="id" value={item.id} /><button className="button" name="status" value="COMPLETED">Mark completed</button></form> : null}
        <form action={setPrivacyRequestStatusAction}><input type="hidden" name="id" value={item.id} /><button className="button danger-outline" name="status" value="DECLINED">Decline request</button></form>
      </div> : null}
    </article>)}</section> : <section className="panel-empty"><h3>No {status.toLowerCase().replaceAll("_", " ")} requests</h3><p>New privacy requests appear here for identity and scope review.</p></section>}
    <nav className="analytics-pagination" aria-label="Privacy request pages"><span>{count} requests · showing up to 30</span>{page > 1 ? <Link className="button secondary" href={`/admin/privacy-requests?status=${status}&page=${page - 1}`}>Previous</Link> : null}{page * 30 < count ? <Link className="button secondary" href={`/admin/privacy-requests?status=${status}&page=${page + 1}`}>Next</Link> : null}</nav>
  </AdminShell>;
}
