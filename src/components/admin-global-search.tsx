"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Result = { kind: "poem" | "collection"; label: string; detail: string; href: string };

export function AdminGlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && !event.altKey) {
        event.preventDefault();
        setOpen(true);
      } else if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => input.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      fetch(`/api/admin/search?q=${encodeURIComponent(query.trim().slice(0, 80))}`, { cache: "no-store", signal: controller.signal })
        .then(async (response) => response.ok ? (await response.json() as { results?: Result[] }).results ?? [] : [])
        .then(setResults)
        .catch(() => { if (!controller.signal.aborted) setResults([]); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 160);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, query]);

  function close() {
    setOpen(false);
    setQuery("");
    setResults([]);
    window.setTimeout(() => closeButton.current?.focus(), 0);
  }

  return <>
    <button ref={closeButton} className="admin-search-trigger" type="button" onClick={() => setOpen(true)} aria-label="Search poems and collections ⌘ K"><Search aria-hidden /><span>Search poems and collections</span><kbd>⌘ K</kbd></button>
    {open ? <div className="admin-search-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <section className="admin-search-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-search-title" onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>('input:not([disabled]),button:not([disabled]),a[href]')];
        if (!items.length) return;
        const first = items[0], last = items.at(-1)!;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }}>
        <h2 className="sr-only" id="admin-search-title">Search poems and collections</h2>
        <div className="admin-search-input-row"><Search aria-hidden /><input ref={input} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") close(); }} maxLength={80} aria-label="Search poems and collections" placeholder="Find a poem or collection…" /><button type="button" onClick={close} aria-label="Close search"><X aria-hidden /></button></div>
        <div className="admin-search-results" aria-live="polite" aria-busy={loading}>
          {query.trim().length < 2 ? <p>Type at least two characters to search the writing library.</p> : loading ? <p>Searching the library…</p> : results.length ? results.map((result) => <Link href={result.href} key={`${result.kind}:${result.href}`} onClick={close}><span className="admin-search-kind">{result.kind}</span><strong>{result.label}</strong><small>{result.detail}</small></Link>) : <p>No matching poems or collections.</p>}
        </div>
        <footer><span>Search is restricted to your administrator session.</span><kbd>Esc</kbd></footer>
      </section>
    </div> : null}
  </>;
}
