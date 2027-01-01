"use client";

import { useState, type FormEvent } from "react";

export function GuestbookForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formElement = event.currentTarget;
    setPending(true); setMessage(""); setError(false);
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/guestbook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: form.get("name"), favouritePoem: form.get("favouritePoem"), body: form.get("body"), visibility: form.get("visibility"), website: form.get("website") }), cache: "no-store" });
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string };
        setError(true);
        setMessage(response.status === 429 ? "Please wait a minute before sending another entry." : result.error === "invalid_entry" ? "Check the name and message, then try again." : "Your entry could not be sent. Please try again.");
        return;
      }
      formElement.reset();
      setMessage("Thank you. Your entry is waiting for review.");
    } catch {
      setError(true); setMessage("Your entry could not be sent. Check your connection and try again.");
    } finally { setPending(false); }
  }
  return <form className="poem-comment-form" onSubmit={submit}>
    <label htmlFor="guestbook-name">Display name<input id="guestbook-name" name="name" required minLength={1} maxLength={80} autoComplete="nickname" /></label>
    <label htmlFor="guestbook-favourite">Favourite poem (optional)<input id="guestbook-favourite" name="favouritePoem" maxLength={180} /></label>
    <label htmlFor="guestbook-body">Message<textarea id="guestbook-body" name="body" required minLength={5} maxLength={2000} rows={5} /></label>
    <label htmlFor="guestbook-visibility">Who can read this?<select id="guestbook-visibility" name="visibility" defaultValue="PUBLIC"><option value="PUBLIC">Public, after approval</option><option value="PRIVATE">Only the author, after review</option></select></label>
    <label className="comment-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
    <p className="field-hint">No email address is requested. Public entries are reviewed before they appear. Private entries remain in the author’s inbox.</p>
    <button className="button" type="submit" disabled={pending}>{pending ? "Sending…" : "Sign the guestbook"}</button>
    {message ? <p className={error ? "form-error" : "comment-success"} role="status">{message}</p> : null}
  </form>;
}
