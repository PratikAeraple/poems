"use client";

import { useState } from "react";

export function AdminEmailNotificationPreference({ initialEnabled, deliveryAvailable }: { initialEnabled: boolean; deliveryAvailable: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [available, setAvailable] = useState(deliveryAvailable);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function change(next: boolean) {
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/admin/notification-preferences", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: next }) });
      const result = await response.json() as { enabled?: boolean; deliveryAvailable?: boolean };
      if (!response.ok || typeof result.enabled !== "boolean") throw new Error("save failed");
      setEnabled(result.enabled); setAvailable(Boolean(result.deliveryAvailable)); setMessage(result.enabled ? "Optional email notifications are on." : "Optional email notifications are off.");
    } catch { setMessage(available ? "The preference could not be saved. Try again." : "Email delivery is unavailable until protected SMTP settings are configured."); }
    finally { setPending(false); }
  }
  return <section className="panel editor-panel admin-email-preference"><h3>Email notifications</h3><p>In-app notifications always remain available. Optional email notices contain only a generic notification and a link to the administrator dashboard, never reader messages or personal submission details.</p><label className="check-row"><input type="checkbox" checked={enabled} disabled={pending || (!available && !enabled)} onChange={(event) => void change(event.target.checked)} /> Send me generic administrator email notifications</label>{!available ? <p className="field-help">Email delivery is unavailable until protected SMTP settings are configured. No email is sent. You can still turn off a previously saved preference.</p> : null}<p role="status" aria-live="polite">{message}</p></section>;
}
