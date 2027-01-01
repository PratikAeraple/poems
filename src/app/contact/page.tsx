import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ContactForm } from "@/components/contact-form";
import { getSiteBranding } from "@/lib/branding";

export const metadata: Metadata = { title: "Contact", description: "Send a private note to Words by Simran." };

export default async function ContactPage() {
  const branding = await getSiteBranding();
  return <div className="shell"><SiteHeader /><main className="simple-page contact-page"><p className="eyebrow">A note between readers</p><h1>Contact</h1><p className="page-intro">Write a private message to {branding.authorName}. Please avoid sending highly sensitive information.</p><section className="panel contact-panel"><h2>Send a private message</h2><ContactForm /></section><p className="contact-availability">Messages are reviewed in the private administrator inbox. Replies by email are unavailable until an email service is configured.</p></main><SiteFooter /></div>;
}
