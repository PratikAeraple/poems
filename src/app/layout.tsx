import type { Metadata } from "next";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-serif-devanagari/400.css";
import "@fontsource/noto-sans-gurmukhi/400.css";
import "@fontsource/noto-serif-gurmukhi/400.css";
import "@fontsource/noto-nastaliq-urdu/400.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/lora/latin-400.css";
import "@fontsource/merriweather/latin-400.css";
import "@fontsource/playfair-display/latin-400.css";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/eb-garamond/latin-400.css";
import "@fontsource/libre-baskerville/latin-400.css";
import "@fontsource/roboto/latin-400.css";
import "@fontsource/montserrat/latin-400.css";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/dancing-script/latin-400.css";
import "@fontsource/caveat/latin-400.css";
import "@fontsource/great-vibes/latin-400.css";
import "./globals.css";
import { getSiteBranding } from "@/lib/branding";
import { cookies } from "next/headers";
import { AnalyticsConsent } from "@/components/analytics-consent";
import { parseConsent } from "@/lib/analytics-security";
import { getSiteAppearance, appearanceStyles } from "@/lib/appearance";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getSiteBranding();
  return {
  metadataBase: new URL(process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com"),
  title: { default: `${branding.siteName} — ${branding.tagline}`, template: `%s · ${branding.siteName}` },
  description: branding.introduction,
  robots: { index: true, follow: true },
  applicationName: branding.siteName,
  appleWebApp: { capable: true, title: branding.siteName, statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/poems-mark.svg", type: "image/svg+xml", sizes: "any" },
      { url: "/poems-icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/poems-icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [jar, appearance] = await Promise.all([cookies(), getSiteAppearance()]);
  const choice = parseConsent(jar.get("poems-analytics-choice")?.value);
  return (
    <html lang="en" suppressHydrationWarning data-default-theme={appearance.defaultTheme} data-theme={appearance.defaultTheme === "system" ? undefined : appearance.defaultTheme}>
      <body><style>{appearanceStyles(appearance)}</style>{children}<AnalyticsConsent initialChoice={choice} /></body>
    </html>
  );
}
