"use client";

import Link from "next/link";
import { useState } from "react";

export function ReaderFavouriteButton({ slug, initiallySaved, signedIn }: { slug: string; initiallySaved: boolean; signedIn: boolean }) {
  const [saved, setSaved] = useState(initiallySaved);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!signedIn) return <Link className="button secondary" href="/account/login">Save to reading list</Link>;
  async function toggle() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/readers/favourites/${encodeURIComponent(slug)}`, { method: saved ? "DELETE" : "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("save failed");
      setSaved(!saved);
    } catch { setMessage("Your reading list could not be updated. Please try again."); }
    finally { setBusy(false); }
  }
  return <span className="reader-favourite-control"><button className="button secondary" type="button" onClick={toggle} disabled={busy} aria-pressed={saved}>{busy ? "Saving…" : saved ? "Remove from reading list" : "Save to reading list"}</button><span role="status">{message}</span></span>;
}
