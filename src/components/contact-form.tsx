"use client";

import { useState } from "react";

export function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  async function submit(form: FormData) {
    setState("sending"); setMessage("");
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ name: form.get("name"), email: form.get("email"), subject: form.get("subject"), message: form.get("message"), website: form.get("website") }) });
      if (response.status === 201 || response.status === 202) {
        setState("sent"); setMessage("Your note was sent to the private inbox. Thank you for writing.");
        (document.querySelector("#contact-form") as HTMLFormElement | null)?.reset();
      } else if (response.status === 429) { setState("error"); setMessage("Please wait a little before sending another note."); }
      else { setState("error"); setMessage("We could not send that note. Check the fields and try again."); }
    } catch { setState("error"); setMessage("The private inbox could not be reached. Please try again later."); }
  }
  return <form id="contact-form" className="contact-form" action={submit}>
    <label>Your name<input name="name" required minLength={1} maxLength={80} autoComplete="name" /></label>
    <label>Email address<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
    <label>Subject<input name="subject" required maxLength={180} /></label>
    <label>Your message<textarea name="message" required minLength={10} maxLength={6000} rows={7} /></label>
    <label className="contact-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
    <button className="button" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send private message"}</button>
    <p className={`contact-status ${state}`} role="status" aria-live="polite">{message}</p>
    <p className="field-help">Your message is stored in the author’s private administrator inbox. No automatic reply is sent.</p>
  </form>;
}
