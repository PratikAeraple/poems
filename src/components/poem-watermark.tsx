import { getSiteBranding } from "@/lib/branding";

export async function PoemWatermark() {
  const branding = await getSiteBranding();
  return <div aria-hidden="true" className="watermark">© {branding.authorName} · poems.brutehack.com</div>;
}
