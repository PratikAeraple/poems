"use client";

import { useState } from "react";

export function PrivacyRequestForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  async function submit(form: FormData) {
    setPending(true); setMessage(""); setError(false);
    try {
      const response = await fetch("/api/privacy-requests", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ name: form.get("name"), email: form.get("email"), kind: form.get("kind"), details: form.get("details"), website: form.get("website") }) });
      if (response.status === 202) {
        (document.querySelector("#privacy-request-form") as HTMLFormElement | null)?.reset();
        setMessage("Your request was submitted for private review. The administrator may need to verify your identity before acting.");
      } else if (response.status === 429) { setError(true); setMessage("Please wait before submitting another privacy request."); }
      else { setError(true); setMessage("We could not submit the request. Check the fields and try again."); }
    } catch { setError(true); setMessage("The request service could not be reached. Please try again later."); }
    finally { setPending(false); }
  }
  return <form id="privacy-request-form" className="contact-form" action={submit}>
    <label>Your name<input name="name" autoComplete="name" required maxLength={80} /></label>
    <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
    <label>Request type<select name="kind" defaultValue="ACCESS"><option value="ACCESS">Access to my information</option><option value="CORRECTION">Correct my information</option><option value="DELETION">Delete my information</option></select></label>
    <label>What should we review?<textarea name="details" rows={5} required minLength={8} maxLength={1000} placeholder="Describe the request without including passwords, authentication codes, or other highly sensitive details." /></label>
    <label className="contact-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
    <button className="button" type="submit" disabled={pending}>{pending ? "Submitting…" : "Submit privacy request"}</button>
    <p className={`contact-status ${error ? "error" : "sent"}`} role="status" aria-live="polite">{message}</p>
  </form>;
}
