import type { Metadata } from "next";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-serif-devanagari/400.css";
import "@fontsource/noto-sans-gurmukhi/400.css";
import "@fontsource/noto-serif-gurmukhi/400.css";
import "@fontsource/noto-nastaliq-urdu/400.css";
import "./globals.css";
import { getSiteBranding } from "@/lib/branding";
import { cookies } from "next/headers";
import { AnalyticsConsent } from "@/components/analytics-consent";
import { parseConsent } from "@/lib/analytics-security";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  return {
  metadataBase: new URL(process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com"),
  title: { default: `${branding.siteName} — ${branding.tagline}`, template: `%s · ${branding.siteName}` },
  description: branding.introduction,
  robots: { index: true, follow: true },
  icons: { icon: "/poems-mark.svg", apple: "/poems-mark.svg" },
  manifest: "/manifest.webmanifest",
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const jar = await cookies();
  const choice = parseConsent(jar.get("poems-analytics-choice")?.value);
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}<AnalyticsConsent initialChoice={choice} /></body>
    </html>
  );
}
