"use client";

import { useState } from "react";

export function AnalyticsSettingsForm({ initialRetentionDays }: { initialRetentionDays: number }) {
  const [days, setDays] = useState(String(initialRetentionDays));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save() {
    setSaving(true); setMessage(""); setError("");
    try {
      const response = await fetch("/api/admin/analytics/settings", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ detailRetentionDays: Number(days) }),
      });
      if (!response.ok) throw new Error("Could not save the retention period. Choose a whole number from 7 to 365 days.");
      setMessage("Saved. The scheduler will apply this policy on its next retention pass.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the retention period. Try again.");
    } finally { setSaving(false); }
  }

  return <div className="analytics-settings-form">
    <label htmlFor="detail-retention-days">Detailed activity retention (days)
      <input id="detail-retention-days" type="number" min={7} max={365} step={1} value={days} onChange={(event) => setDays(event.target.value)} />
    </label>
    <p>Choose 7–365 days. Lowering this value permanently removes older detail at the next scheduler pass. Raising it cannot restore records already deleted.</p>
    <button className="button" type="button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save retention"}</button>
    {message ? <p role="status">{message}</p> : null}
    {error ? <p role="alert" className="analytics-consent-error">{error}</p> : null}
  </div>;
}
