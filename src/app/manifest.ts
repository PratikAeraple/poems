import type { MetadataRoute } from "next";
import { getSiteBranding } from "@/lib/branding";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const branding = await getSiteBranding();
  return {
    name: branding.siteName,
    short_name: branding.siteName,
    description: branding.introduction,
    start_url: "/",
    display: "standalone",
    background_color: "#f8f5ef",
    theme_color: "#f8f5ef",
    icons: [
      { src: "/poems-mark.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/poems-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/poems-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
