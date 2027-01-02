import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DeleteReaderAccount, ReaderEmailChangeForm, ReaderPasswordChangeForm, ReaderProfileForm, ReaderSignOut } from "./account-forms";
import { AnalyticsProfileLink } from "@/components/analytics-profile-link";
import { ReaderAvatarForm } from "./reader-avatar-form";
import { currentReader } from "@/lib/reader-auth";
import { db } from "@/lib/db";
import { publicPoemWhere } from "@/lib/poems";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default async function ReaderAccountPage() {
  const reader = await currentReader();
  if (!reader) redirect("/account/login");
  const [favourites, account] = await Promise.all([
    db.readerFavourite.findMany({ where: { readerId: reader.id, poem: publicPoemWhere }, orderBy: { createdAt: "desc" }, take: 100, select: { poem: { select: { title: true, slug: true, excerpt: true } }, createdAt: true } }),
    db.reader.findUnique({ where: { id: reader.id }, select: { avatarStoredName: true, passwordHash: true } }),
  ]);
  return <div className="shell"><SiteHeader /><main className="account-page"><p className="eyebrow">Your reading list</p><h1>Hello, {reader.displayName}.</h1><p>Your account is separate from administrator access. Only public poems can be saved here.</p><ReaderSignOut /><section className="account-favourites"><h2>Saved poems</h2>{favourites.length ? <ul>{favourites.map(({ poem }) => <li key={poem.slug}><Link href={`/poems/${poem.slug}`}>{poem.title}</Link>{poem.excerpt ? <p>{poem.excerpt}</p> : null}</li>)}</ul> : <p>No saved poems yet. You can save one from any public poem.</p>}</section><section className="account-profile"><h2>Profile</h2><p>Your display name appears in your reading account. It does not change earlier comments or guestbook entries.</p><ReaderProfileForm initialDisplayName={reader.displayName} /><ReaderAvatarForm displayName={reader.displayName} avatarVersion={account?.avatarStoredName ?? null} /></section><section className="account-profile"><h2>Email address</h2><p>Change takes effect only after confirming a one-time link sent to the new address.</p><ReaderEmailChangeForm currentEmail={reader.email} /></section><section className="account-profile"><h2>Password and sessions</h2>{account?.passwordHash ? <><p>Use your current password to set a new one. We end all existing reader sessions after the change.</p><ReaderPasswordChangeForm /></> : <p>This account uses Google sign-in and does not have a local password to change.</p>}</section><AnalyticsProfileLink /><section className="account-delete"><h2>Account data</h2><p>Download an account copy as JSON. It includes account details, currently public saved poems, and any analytics history you explicitly linked to this profile; it excludes authentication secrets and unrelated visitors.</p><a className="button secondary" href="/api/readers/me/export">Download my account data</a><p>Deleting your reader account removes its saved-poem list and private profile photo, any explicitly linked analytics history, and signs out all sessions. Existing public comments and guestbook entries are not automatically removed because they are moderated records.</p><DeleteReaderAccount /></section></main><SiteFooter /></div>;
}
