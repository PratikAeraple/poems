import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DeleteReaderAccount, ReaderEmailChangeForm, ReaderPasswordChangeForm, ReaderProfileForm, ReaderSignOut } from "./account-forms";
import { AnalyticsProfileLink } from "@/components/analytics-profile-link";
import { ReaderAvatarForm } from "./reader-avatar-form";
import { currentReader } from "@/lib/reader-auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default async function ReaderAccountPage() {
  const reader = await currentReader();
  if (!reader) redirect("/account/login");
  const account = await db.reader.findUnique({ where: { id: reader.id }, select: { avatarStoredName: true, passwordHash: true } });
  return <div className="shell"><SiteHeader /><main className="account-page"><p className="eyebrow">Reader account</p><h1>Hello, {reader.displayName}.</h1><p>Your account is separate from administrator access. Public writing remains open to everyone.</p><ReaderSignOut /><section className="account-profile"><h2>Profile</h2><p>Your display name appears in your reader account. It does not change earlier comments.</p><ReaderProfileForm initialDisplayName={reader.displayName} /><ReaderAvatarForm displayName={reader.displayName} avatarVersion={account?.avatarStoredName ?? null} /></section><section className="account-profile"><h2>Email address</h2><p>Change takes effect only after confirming a one-time link sent to the new address.</p><ReaderEmailChangeForm currentEmail={reader.email} /></section><section className="account-profile"><h2>Password and sessions</h2>{account?.passwordHash ? <><p>Use your current password to set a new one. We end all existing reader sessions after the change.</p><ReaderPasswordChangeForm /></> : <p>This account uses Google sign-in and does not have a local password to change.</p>}</section><AnalyticsProfileLink /><section className="account-delete"><h2>Account data</h2><p>Download an account copy as JSON. It includes account details and any analytics history you explicitly linked to this profile; it excludes authentication secrets and unrelated visitors.</p><a className="button secondary" href="/api/readers/me/export">Download my account data</a><p>Deleting your reader account removes its private profile photo, any explicitly linked analytics history, and signs out all sessions. Existing public comments remain as moderated records.</p><DeleteReaderAccount /></section></main><SiteFooter /></div>;
}
