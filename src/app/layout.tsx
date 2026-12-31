import type { Metadata } from "next";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-serif-devanagari/400.css";
import "@fontsource/noto-sans-gurmukhi/400.css";
import "@fontsource/noto-serif-gurmukhi/400.css";
import "@fontsource/noto-nastaliq-urdu/400.css";
import "./globals.css";
import { getSiteBranding } from "@/lib/branding";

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
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
