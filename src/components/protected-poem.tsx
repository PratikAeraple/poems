"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";

export function ProtectedPoem({ children, title, language, authorName = "Simran", canonicalUrl }: { children: ReactNode; title: string; language: string; authorName?: string; canonicalUrl: string }) {
  const [notice, setNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const showNotice = useCallback(() => { setNotice(true); window.setTimeout(() => setNotice(false), 3600); }, []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      if (!["c", "x", "a", "s", "p"].includes(key)) return;
      const selection = window.getSelection();
      const article = document.querySelector(".protected-writing");
      if (article && selection?.rangeCount && article.contains(selection.anchorNode)) { event.preventDefault(); showNotice(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showNotice]);
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2200); }
    } catch { /* Dismissal or unavailable share target is not an application error. */ }
  }
  const block = (event: React.SyntheticEvent) => { event.preventDefault(); showNotice(); };
  return <>
    <article className="poem-protection-frame"><div className="watermark-tile" aria-hidden="true">© {authorName} · poems.brutehack.com</div><div className="poem-text protected-writing" lang={language} dir={language === "ur" ? "rtl" : "auto"} onCopy={block} onCut={block} onContextMenu={block} onDragStart={block}>{children}</div><div className="print-only" aria-hidden="true"><h2>{title}</h2><p>This literary work is protected by copyright.</p><p>© {authorName}. All rights reserved.</p><p>Unauthorized reproduction, publication or redistribution is prohibited except where permitted by applicable law.</p><p>Read the original work at: {canonicalUrl}</p></div></article>
    <button className="text-link share-link" type="button" onClick={share}>{copied ? "Link copied" : "Share this page"}</button>
    {notice ? <div className="poem-notice" role="status">Some words are meant to be felt, not copied.<small>© {authorName}. All rights reserved. Please share the original link.</small><button type="button" onClick={share}>Share link</button></div> : null}
  </>;
}
