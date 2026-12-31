import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function signingKey() {
  const encoded = process.env.POEMS_TOTP_ENCRYPTION_KEY;
  if (!encoded) throw new Error("analytics signing key unavailable");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("analytics signing key invalid");
  return createHmac("sha256", key).update("poems-analytics-cookie-v1").digest();
}

function mac(purpose: string, value: string) {
  return createHmac("sha256", signingKey()).update(`${purpose}\0${value}`).digest("base64url");
}

export function signAnalyticsValue(purpose: "consent" | "visitor" | "session", value: string) {
  return `${value}.${mac(purpose, value)}`;
}

export function verifyAnalyticsValue(purpose: "consent" | "visitor" | "session", signed: string | undefined) {
  if (!signed || signed.length > 256) return null;
  const separator = signed.lastIndexOf(".");
  if (separator < 1) return null;
  const value = signed.slice(0, separator);
  const supplied = Buffer.from(signed.slice(separator + 1));
  const expected = Buffer.from(mac(purpose, value));
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  return value;
}

export function parseConsent(signed: string | undefined, now = Date.now()): "accepted" | "declined" | null {
  const value = verifyAnalyticsValue("consent", signed);
  if (!value) return null;
  const match = /^(accepted|declined):(\d{13})$/.exec(value);
  if (!match) return null;
  const createdAt = Number(match[2]);
  if (createdAt > now + 60_000 || now - createdAt > COOKIE_MAX_AGE_SECONDS * 1000) return null;
  return match[1] as "accepted" | "declined";
}

export function sanitizedPath(input: unknown) {
  if (typeof input !== "string" || input.length > 512 || !input.startsWith("/") || input.startsWith("//") || input.includes("\\")) return null;
  if (/[\u0000-\u001f\u007f]/.test(input)) return null;
  const path = input.split(/[?#]/, 1)[0];
  return path && path.startsWith("/") ? path : null;
}

export function validDimension(value: unknown, max = 10_000) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max ? value : null;
}

export function countryFromCloudflareHeader(value: string | null | undefined) {
  if (!value) return null;
  const country = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(country) && country !== "XX" && country !== "T1" ? country : null;
}

export function classifyDevice(userAgent: string) {
  const ua = userAgent.slice(0, 512);
  const bot = /bot|crawler|spider|slurp|headless|lighthouse|preview/i.test(ua);
  const deviceType = /ipad|tablet|playbook|silk/i.test(ua) ? "tablet" : /mobile|iphone|ipod|android/i.test(ua) ? "mobile" : "desktop";
  const browser = /EdgA?\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /CriOS\//.test(ua) ? "Chrome" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) && !/Chrome\//.test(ua) ? "Safari" : "Unknown";
  const operatingSystem = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Unknown";
  return { bot, deviceType, browser, operatingSystem };
}

export function safeUtm(value: unknown, max = 120) {
  if (typeof value !== "string") return null;
  const result = value.trim().slice(0, max);
  return /^[\p{L}\p{N}._ -]+$/u.test(result) && result.length ? result : null;
}

export function sourceFrom(referrer: string | null, utmSource: string | null) {
  if (utmSource) return utmSource.toLowerCase();
  if (!referrer) return "direct";
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    if (host === "google.com" || host.endsWith(".google.com")) return "google";
    if (host === "bing.com" || host.endsWith(".bing.com")) return "bing";
    if (host === "instagram.com" || host.endsWith(".instagram.com")) return "instagram";
    if (host === "facebook.com" || host.endsWith(".facebook.com")) return "facebook";
    if (host === "wa.me" || host === "whatsapp.com" || host.endsWith(".whatsapp.com")) return "whatsapp";
    if (host === "linkedin.com" || host.endsWith(".linkedin.com")) return "linkedin";
    return host.slice(0, 255);
  } catch { return "unknown"; }
}

export const analyticsCookieMaxAge = COOKIE_MAX_AGE_SECONDS;
