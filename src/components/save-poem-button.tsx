"use client";

import { useEffect, useState } from "react";
import { parseSavedPoems, SAVED_POEMS_KEY, toggleSavedPoem } from "@/lib/saved-poems";

export function SavePoemButton({ slug, title }: { slug: string; title: string }) {
  const [saved, setSaved] = useState(false);
  const [available, setAvailable] = useState(true);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try { setSaved(parseSavedPoems(JSON.parse(localStorage.getItem(SAVED_POEMS_KEY) ?? "[]")).some((poem) => poem.slug === slug)); }
      catch { setAvailable(false); }
    });
    return () => cancelAnimationFrame(frame);
  }, [slug]);
  function toggle() {
    try {
      const current = parseSavedPoems(JSON.parse(localStorage.getItem(SAVED_POEMS_KEY) ?? "[]"));
      const next = toggleSavedPoem(current, { slug, title });
      localStorage.setItem(SAVED_POEMS_KEY, JSON.stringify(next));
      setSaved(next.some((poem) => poem.slug === slug));
    } catch { setAvailable(false); }
  }
  if (!available) return <p className="field-hint">This browser is not available for a private saved-poem list.</p>;
  return <button className="text-link save-poem-button" type="button" aria-pressed={saved} onClick={toggle}>{saved ? "Remove from saved poems" : "Save this poem"}</button>;
}
