import Link from "next/link";
import { getSiteBranding } from "@/lib/branding";
export const dynamic = "force-dynamic";
export default async function NotFound() { const branding = await getSiteBranding(); return <main className="login-wrap"><section className="login-card"><p className="eyebrow">{branding.siteName}</p><h1>That page is not here.</h1><p>The address may have changed, or the writing may not be public.</p><Link className="button" href="/">Return home</Link></section></main>; }
