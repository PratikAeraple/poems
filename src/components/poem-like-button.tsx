"use client";

import { Heart } from "lucide-react";
import { useEffect, useState } from "react";

export function PoemLikeButton({ slug }: { slug: string }) {
  const [count, setCount] = useState<number | null>(null);
  const [liked, setLiked] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/poems/${encodeURIComponent(slug)}/like`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => { if (!response.ok) return null; return await response.json() as { count: number; liked: boolean }; })
      .then((result) => { if (result) { setCount(result.count); setLiked(result.liked); } })
      .catch(() => undefined);
    return () => controller.abort();
  }, [slug]);

  async function toggle() {
    if (pending) return;
    setPending(true);
    const next = !liked;
    try {
      const response = await fetch(`/api/poems/${encodeURIComponent(slug)}/like`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ liked: next }), cache: "no-store" });
      if (!response.ok) throw new Error("Like could not be saved");
      const result = await response.json() as { count: number; liked: boolean };
      setCount(result.count);
      setLiked(result.liked);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return <div className="poem-like-row"><button className={`poem-like-button${liked ? " is-liked" : ""}`} type="button" aria-pressed={liked} disabled={pending} onClick={toggle}><Heart aria-hidden fill={liked ? "currentColor" : "none"} />{liked ? "Appreciated" : "Appreciate this poem"}</button>{count !== null ? <span aria-live="polite">{count} {count === 1 ? "appreciation" : "appreciations"}</span> : null}{error ? <span role="status">That appreciation could not be saved. Please retry.</span> : null}</div>;
}
