"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { parseSavedPoems, SAVED_POEMS_KEY, type SavedPoem } from "@/lib/saved-poems";

export function SavedPoemsList() {
  const [items, setItems] = useState<SavedPoem[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try { setItems(parseSavedPoems(JSON.parse(localStorage.getItem(SAVED_POEMS_KEY) ?? "[]"))); }
      catch { setItems([]); }
      setLoaded(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  function remove(slug: string) {
    const next = items.filter((item) => item.slug !== slug);
    setItems(next);
    try { localStorage.setItem(SAVED_POEMS_KEY, JSON.stringify(next)); } catch { /* The displayed list still updates in memory. */ }
  }
  if (!loaded) return <p role="status">Loading saved poems…</p>;
  if (!items.length) return <section className="panel-empty"><h2>Your list is quiet for now.</h2><p>Use “Save this poem” on a public poem to keep its link in this browser.</p><Link className="button secondary" href="/poems">Browse poems</Link></section>;
  return <div className="saved-poems-list">{items.map((item) => <article className="saved-poem-row" key={item.slug}><div><Link href={`/poems/${item.slug}`}>{item.title}</Link><time dateTime={item.savedAt}>Saved {new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(new Date(item.savedAt))}</time></div><button className="button secondary" type="button" onClick={() => remove(item.slug)} aria-label={`Remove ${item.title} from saved poems`}>Remove</button></article>)}</div>;
}
