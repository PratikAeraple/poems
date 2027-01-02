import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PrivacyRequestForm } from "@/components/privacy-request-form";

export const metadata: Metadata = { title: "Privacy request", description: "Request access, correction, or deletion of information held by Words by Simran." };
export const dynamic = "force-dynamic";

export default function PrivacyRequestPage() {
  return <div className="shell"><SiteHeader /><main className="simple-page contact-page"><p className="eyebrow">Your information</p><h1>Privacy request</h1><p className="page-intro">Use this form to request access to, correction of, or deletion of information held by Words by Simran. A request enters a private review queue. The site owner will verify identity and scope before disclosing or changing information. Do not send passwords, one-time codes, or other highly sensitive details.</p><section className="panel contact-panel"><h2>Submit a request</h2><PrivacyRequestForm /></section><p className="contact-availability">For reader-account information, you can also <Link href="/account">download or delete your account directly</Link> after signing in.</p></main><SiteFooter /></div>;
}
