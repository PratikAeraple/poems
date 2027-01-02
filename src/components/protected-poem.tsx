"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import type { ContentProtectionSettings } from "@/lib/content-protection";

export function ProtectedPoem({ children, title, language, authorName = "Simran", year, canonicalUrl, settings }: { children: ReactNode; title: string; language: string; authorName?: string; year: number; canonicalUrl: string; settings: ContentProtectionSettings }) {
  const [notice, setNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [concealed, setConcealed] = useState(false);
  const [sessionReference, setSessionReference] = useState<string | null>(null);
  const showNotice = useCallback(() => { setNotice(true); window.setTimeout(() => setNotice(false), 3600); }, []);
  const recordProtectionEvent = useCallback((protectionType: "copy" | "cut" | "context_menu" | "drag" | "print" | "save") => {
    void fetch("/api/analytics/events", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "protection", path: window.location.pathname, protectionType }), keepalive: true }).catch(() => undefined);
  }, []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      const restricted = settings.enabled && ((settings.blockCopy && ["c", "x", "a"].includes(key)) || (settings.restrictBrowserSave && ["s", "p"].includes(key)));
      if (!restricted) return;
      const selection = window.getSelection();
      const article = document.querySelector(".protected-writing");
      if (article && selection?.rangeCount && article.contains(selection.anchorNode)) { event.preventDefault(); showNotice(); void recordProtectionEvent(key === "p" ? "print" : key === "s" ? "save" : key === "x" ? "cut" : "copy"); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settings.enabled, settings.blockCopy, settings.restrictBrowserSave, recordProtectionEvent, showNotice]);
  useEffect(() => {
    if (!settings.enabled || !settings.concealWhenHidden) return;
    const update = () => setConcealed(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [settings.enabled, settings.concealWhenHidden]);
  useEffect(() => {
    if (!settings.sessionWatermarkEnabled) return;
    let active = true;
    let consentEpoch = 0;
    const loadReference = async () => {
      const requestEpoch = consentEpoch;
      for (let attempt = 0; attempt < 5 && active; attempt++) {
        try {
          const response = await fetch(`/api/analytics/session-reference?path=${encodeURIComponent(window.location.pathname)}`, { credentials: "same-origin", cache: "no-store" });
          const payload = response.ok ? await response.json() as { reference?: unknown } : null;
          const reference = typeof payload?.reference === "string" && /^[A-F0-9]{12}$/.test(payload.reference) ? payload.reference : null;
          if (active && requestEpoch === consentEpoch) setSessionReference(reference);
          if (requestEpoch !== consentEpoch) return;
          if (reference || response.status !== 202) return;
          await new Promise((resolve) => window.setTimeout(resolve, 350));
        } catch { if (active && requestEpoch === consentEpoch) setSessionReference(null); return; }
      }
    };
    const onConsentChange = (event: Event) => {
      consentEpoch++;
      if ((event as CustomEvent).detail === "accepted") void loadReference();
      else setSessionReference(null);
    };
    void loadReference();
    window.addEventListener("poems:analytics-consent-changed", onConsentChange);
    return () => { active = false; window.removeEventListener("poems:analytics-consent-changed", onConsentChange); };
  }, [settings.sessionWatermarkEnabled]);
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2200); }
      void fetch("/api/analytics/events", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "share", path: window.location.pathname }), keepalive: true }).catch(() => undefined);
    } catch { /* Dismissal or unavailable share target is not an application error. */ }
  }
  const block = (protectionType: "copy" | "cut" | "context_menu" | "drag") => (event: React.SyntheticEvent) => { event.preventDefault(); showNotice(); recordProtectionEvent(protectionType); };
  const visibleSessionReference = settings.sessionWatermarkEnabled ? sessionReference : null;
  const watermark = `${settings.watermarkText.replaceAll("{author}", authorName)}${visibleSessionReference ? ` · ${visibleSessionReference}` : ""}`;
  const active = settings.enabled;
  return <>
    <article className={`poem-protection-frame${concealed ? " poem-concealed" : ""}${active && settings.restrictPrinting ? " is-print-restricted" : ""}`}>
      {active && settings.watermarkEnabled ? <div className={`watermark-tile${settings.repeatedWatermark ? " is-repeated" : ""}`} aria-hidden="true" style={{ opacity: settings.watermarkOpacity, color: settings.watermarkColor, fontSize: `${settings.watermarkFontSize}px`, columnGap: `${settings.watermarkHorizontalSpacing}px`, rowGap: `${settings.watermarkVerticalSpacing}px`, transform: `translate(-50%,-50%) rotate(${settings.watermarkRotation}deg)` }}>{Array.from({ length: settings.repeatedWatermark ? 18 : 1 }, (_, index) => <span key={index}>{watermark}</span>)}</div> : null}
      <div className={`poem-text protected-writing${active && settings.disableSelection ? " is-unselectable" : ""}${active && settings.blockDrag ? " blocks-drag" : ""}`} lang={language} dir={language === "ur" ? "rtl" : "auto"} onCopy={active && settings.blockCopy ? block("copy") : undefined} onCut={active && settings.blockCopy ? block("cut") : undefined} onContextMenu={active && settings.blockContextMenu ? block("context_menu") : undefined} onDragStart={active && settings.blockDrag ? block("drag") : undefined}>{children}</div>
      {active && settings.restrictPrinting ? <div className="print-only" aria-hidden="true"><h2>{title}</h2><p>This literary work is protected by copyright.</p><p>© {year} {authorName}. All rights reserved.</p><p>Unauthorized reproduction, publication or redistribution is prohibited except where permitted by applicable law.</p><p>Read the original work at: {canonicalUrl}</p></div> : null}
    </article>
    <button className="text-link share-link" type="button" onClick={share}>{copied ? "Link copied" : "Share this page"}</button>
    {notice ? <div className="poem-notice" role="status"><button className="poem-notice-close" type="button" aria-label="Close copyright notice" onClick={() => setNotice(false)}>Close</button><strong>{settings.warningMessage}</strong><small>© {authorName}. All rights reserved. Please share the original link.</small><button type="button" onClick={share}>Share link</button></div> : null}
  </>;
}
