import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { GuestbookForm } from "@/components/guestbook-form";
import { getSiteBranding } from "@/lib/branding";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guestbook", description: "Leave a note for Words by Simran." };

export default async function GuestbookPage() {
  const [branding, entries] = await Promise.all([
    getSiteBranding(),
    db.guestbookEntry.findMany({ where: { status: "APPROVED", visibility: "PUBLIC" }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, displayName: true, favouritePoem: true, body: true, createdAt: true } }),
  ]);
  return <div className="shell"><SiteHeader /><main className="simple-page guestbook-page"><p className="eyebrow">A little book of visitors</p><h1>Guestbook</h1><p className="page-intro">Leave a note for {branding.authorName}. You can share it publicly after review or keep it private for the author.</p>
    <section className="panel guestbook-form-panel"><h2>Write a note</h2><GuestbookForm /></section>
    <section className="guestbook-entries"><h2>Reader notes</h2>{entries.length ? entries.map((entry) => <article className="guestbook-entry" key={entry.id}><p>{entry.body}</p><footer><strong>{entry.displayName}</strong>{entry.favouritePoem ? <span>Favourite poem: {entry.favouritePoem}</span> : null}<time dateTime={entry.createdAt.toISOString()}>{new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(entry.createdAt)}</time></footer></article>) : <div className="panel-empty"><h3>The guestbook is waiting for its first note.</h3><p>Approved public entries will appear here.</p></div>}</section>
  </main><SiteFooter /></div>;
}
