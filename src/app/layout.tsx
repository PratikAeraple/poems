import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com"),
  title: { default: "Words by Pratik — Some things are easier to write than to say.", template: "%s · Words by Pratik" },
  description: "Original poems and writing by Pratik Aeraple.",
  robots: { index: true, follow: true },
  icons: { icon: "/poems-mark.svg", apple: "/poems-mark.svg" },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
