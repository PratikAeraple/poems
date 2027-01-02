import { z } from "zod";
import { createHash } from "node:crypto";

const profileSchema = z.object({ sub: z.string().trim().min(1).max(255), email: z.string().trim().email().max(254), email_verified: z.literal(true), name: z.string().trim().max(200).optional() });

export function readerGoogleConfig(env: Readonly<Record<string, string | undefined>> = process.env) {
  const clientId = env.POEMS_GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.POEMS_GOOGLE_CLIENT_SECRET;
  const publicUrl = env.PUBLIC_BASE_URL?.trim();
  if (!clientId || clientId.length > 512 || !clientSecret || clientSecret.length > 4096 || !publicUrl) return null;
  try {
    const site = new URL(publicUrl);
    const localTestOrigin = env.POEMS_TEST_MODE === "1" && ["localhost", "127.0.0.1"].includes(site.hostname);
    if ((!localTestOrigin && site.protocol !== "https:") || site.username || site.password || site.search || site.hash || (site.pathname !== "/" && site.pathname !== "")) return null;
    return { clientId, clientSecret, siteOrigin: site.origin, redirectUri: `${site.origin}/api/readers/google/callback` };
  } catch { return null; }
}

export function readerGoogleAuthorizationUrl(config: NonNullable<ReturnType<typeof readerGoogleConfig>>, state: string, verifier: string) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", createHash("sha256").update(verifier).digest("base64url"));
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url;
}

export function parseVerifiedGoogleProfile(value: unknown) {
  const parsed = profileSchema.safeParse(value);
  if (!parsed.success) return null;
  const email = parsed.data.email.toLowerCase();
  if (email.length > 254) return null;
  const displayName = (parsed.data.name?.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() || email.split("@")[0]).slice(0, 80);
  return { subject: parsed.data.sub, email, displayName };
}
