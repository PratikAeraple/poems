"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnalyticsTracker } from "@/components/analytics-tracker";

type Choice = "accepted" | "declined" | null;

export function AnalyticsConsent({ initialChoice }: { initialChoice: Choice }) {
  const [choice, setChoice] = useState(initialChoice);
  const [open, setOpen] = useState(initialChoice === null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onHash = () => { if (window.location.hash === "#analytics-preferences") setOpen(true); };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  async function save(next: "accepted" | "declined") {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/analytics/consent", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choice: next }) });
      if (!response.ok) throw new Error("preference save failed");
      setChoice(next);
      window.dispatchEvent(new CustomEvent("poems:analytics-consent-changed", { detail: next }));
      setOpen(false);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  const trackingAllowed = choice === "accepted" && !pathname.startsWith("/admin");
  return <>
    {trackingAllowed ? <AnalyticsTracker /> : null}
    {!pathname.startsWith("/admin") && open ? <section id="analytics-preferences" className="analytics-consent" aria-labelledby="analytics-consent-title" aria-live="polite">
      <div><h2 id="analytics-consent-title">A little privacy choice</h2><p>Optional first-party analytics help Simran understand which writing readers enjoy. We record page visits, reading activity, and basic browser details only if you accept. No advertising trackers or third-party analytics are used. Read the <a href="/privacy">privacy notice</a>.</p>{error ? <p className="analytics-consent-error" role="alert">Your preference could not be saved. Please try again.</p> : null}</div>
      <div className="analytics-consent-actions"><button className="button secondary" type="button" disabled={busy} onClick={() => void save("declined")}>Decline</button><button className="button" type="button" disabled={busy} onClick={() => void save("accepted")}>{busy ? "Saving…" : "Accept analytics"}</button></div>
    </section> : null}
  </>;
}
