import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { PoetryCardStudio } from "@/components/poetry-card-studio";
import { requireAdmin } from "@/lib/auth";
import { getSiteBranding } from "@/lib/branding";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PoetryCardsPage() {
  const admin = await requireAdmin();
  const [branding, poems] = await Promise.all([
    getSiteBranding(),
    db.poem.findMany({ orderBy: { updatedAt: "desc" }, take: 100, select: { id: true, title: true, content: true } }),
  ]);
  return <AdminShell title="Poetry cards" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Publishing studio</p><h2>Poetry cards</h2><p>Create share-ready artwork locally. The source writing and background photographs stay in this authenticated browser session.</p></div><Link className="button secondary" href="/admin/publishing/exports">Author exports</Link></div>
    {poems.length ? <PoetryCardStudio poems={poems} authorName={branding.authorName} domain="poems.brutehack.com" /> : <section className="panel-empty"><h3>Start with a draft or poem</h3><p>Save a piece of writing first, then return here to create a card.</p><Link className="button" href="/admin/poems/new">Write new</Link></section>}
  </AdminShell>;
}
