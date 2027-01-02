"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Mode = "login" | "register";

export function AccountForm({ mode, emailEnabled }: { mode: Mode; emailEnabled: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true); setMessage("");
    const form = new FormData(formElement);
    const payload = mode === "register"
      ? { email: form.get("email"), displayName: form.get("displayName"), password: form.get("password") }
      : { email: form.get("email"), password: form.get("password") };
    try {
      const response = await fetch(`/api/readers/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), credentials: "same-origin" });
      const body = await response.json().catch(() => ({})) as { error?: string; submitted?: boolean; signedIn?: boolean };
      if (!response.ok) {
        setMessage(body.error === "reader_registration_unavailable" ? "Email verification is not configured yet. Reader registration is temporarily unavailable." : body.error === "request_rate_limited" ? "Please wait before trying again." : "We could not complete that request. Check your details and try again.");
        return;
      }
      if (mode === "login" && body.signedIn) { router.push("/account"); return; }
      setMessage("If the address can be registered, a verification link will be sent. Check your inbox.");
      formElement.reset();
    } catch { setMessage("The request could not reach the site. Please try again."); }
    finally { setBusy(false); }
  }

  return <form className="account-form" onSubmit={submit}>
    {mode === "register" && <label>Display name<input name="displayName" autoComplete="nickname" required maxLength={80} /></label>}
    <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
    <label>Password<input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 12 : 1} maxLength={128} /></label>
    {mode === "register" && <p className="account-help">Use at least 12 characters. Email verification is {emailEnabled ? "available" : "currently unavailable"}.</p>}
    <button className="button primary" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create reader account"}</button>
    <p className="account-feedback" aria-live="polite">{message}</p>
    <p>{mode === "login" ? <>New here? <Link href="/account/register">Create an account</Link></> : <>Already registered? <Link href="/account/login">Sign in</Link></>}</p>
  </form>;
}

export function VerifyReaderAccount() {
  const router = useRouter();
  const started = useRef(false);
  const [state, setState] = useState("Checking your verification link…");
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    window.history.replaceState(null, "", window.location.pathname);
    if (!token) { queueMicrotask(() => setState("This verification link is missing or incomplete.")); return; }
    void fetch("/api/readers/verify", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ token }) })
      .then(async (response) => { if (!response.ok) throw new Error("expired"); router.push("/account"); })
      .catch(() => setState("This link is invalid, expired, or already used. You can request a new account verification from the sign-in page."));
  }, [router]);
  return <p role="status">{state}</p>;
}

export function ReaderSignOut() {
  const router = useRouter();
  const [error, setError] = useState("");
  async function signOut() {
    const response = await fetch("/api/readers/logout", { method: "POST", credentials: "same-origin" });
    if (response.ok) router.push("/"); else setError("Sign out could not be completed. Please retry.");
  }
  return <div><button type="button" className="button secondary" onClick={signOut}>Sign out</button><span role="status">{error}</span></div>;
}

export function ReaderProfileForm({ initialDisplayName }: { initialDisplayName: string }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/readers/me", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ displayName }) });
      if (!response.ok) throw new Error("save failed");
      const result = await response.json() as { displayName: string };
      setDisplayName(result.displayName);
      setMessage("Your display name was updated.");
      router.refresh();
    } catch { setMessage("Your display name could not be updated. Please retry."); }
    finally { setBusy(false); }
  }
  return <form className="account-form" onSubmit={save}><label htmlFor="readerDisplayName">Display name<input id="readerDisplayName" name="displayName" autoComplete="nickname" maxLength={80} required value={displayName} onChange={(event) => { setDisplayName(event.target.value); setMessage(""); }} /></label><button className="button secondary" type="submit" disabled={busy || displayName.trim() === initialDisplayName}>{busy ? "Saving…" : "Save display name"}</button><p role="status">{message}</p></form>;
}

export function ReaderEmailChangeForm({ currentEmail }: { currentEmail: string }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true); setMessage("");
    const email = String(new FormData(form).get("email") ?? "");
    try {
      const response = await fetch("/api/readers/email-change", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setMessage(body.error === "email_delivery_unavailable" ? "Email delivery is not configured. Your address has not changed." : body.error === "request_rate_limited" ? "Please wait before trying again." : "We could not start that change. Please sign in again and retry.");
        return;
      }
      setMessage("If that address can be used, a confirmation link has been sent. Your current address remains active until you confirm.");
      form.reset();
    } catch { setMessage("The request could not reach the site. Please try again."); }
    finally { setBusy(false); }
  }
  return <form className="account-form" onSubmit={submit}><p>Current address: <strong>{currentEmail}</strong></p><label htmlFor="readerNewEmail">New email address<input id="readerNewEmail" type="email" name="email" autoComplete="email" maxLength={254} required /></label><p className="account-help">We send a one-time confirmation link to the new address. Your sign-in sessions are ended after confirmation.</p><button className="button secondary" type="submit" disabled={busy}>{busy ? "Sending…" : "Send confirmation link"}</button><p role="status">{message}</p></form>;
}

export function ReaderPasswordChangeForm() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const currentPassword = String(values.get("currentPassword") ?? "");
    const newPassword = String(values.get("newPassword") ?? "");
    const confirmPassword = String(values.get("confirmPassword") ?? "");
    if (newPassword !== confirmPassword) { setMessage("The new passwords do not match."); return; }
    if (newPassword === currentPassword) { setMessage("Choose a password different from your current password."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/readers/password", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword, newPassword }) });
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        const messages: Record<string, string> = {
          current_password_incorrect: "The current password was not accepted.",
          invalid_password_change: "Choose a different password with at least 12 characters.",
          password_change_unavailable: "This account uses Google sign-in and has no local password to change.",
          password_changed_elsewhere: "Your password changed in another request. Sign in again with the latest password.",
          request_rate_limited: "Too many attempts. Please wait before trying again.",
        };
        setMessage(messages[body.error ?? ""] ?? "The password could not be changed. Please sign in again and retry.");
        return;
      }
      form.reset();
      router.push("/account/login?password=changed");
    } catch { setMessage("The request could not reach the site. Please try again."); }
    finally { setBusy(false); }
  }
  return <form className="account-form" onSubmit={submit}><label htmlFor="readerCurrentPassword">Current password<input id="readerCurrentPassword" type="password" name="currentPassword" autoComplete="current-password" minLength={1} maxLength={128} required /></label><label htmlFor="readerNewPassword">New password<input id="readerNewPassword" type="password" name="newPassword" autoComplete="new-password" minLength={12} maxLength={128} required /></label><label htmlFor="readerConfirmPassword">Confirm new password<input id="readerConfirmPassword" type="password" name="confirmPassword" autoComplete="new-password" minLength={12} maxLength={128} required /></label><p className="account-help">Changing your password signs out every reader session on every device.</p><button className="button secondary" type="submit" disabled={busy}>{busy ? "Changing password…" : "Change password"}</button><p role="status">{message}</p></form>;
}

export function CompleteEmailChange() {
  const router = useRouter();
  const started = useRef(false);
  const [message, setMessage] = useState("Checking confirmation link…");
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    window.history.replaceState(null, "", window.location.pathname);
    if (!token) { queueMicrotask(() => setMessage("This confirmation link is missing or incomplete.")); return; }
    void fetch("/api/readers/email-change/complete", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) })
      .then(async (response) => { if (!response.ok) throw new Error("invalid"); setMessage("Email changed. Please sign in again."); router.push("/account/login"); })
      .catch(() => setMessage("This link is invalid, expired, already used, or the address is no longer available."));
  }, [router]);
  return <p role="status">{message}</p>;
}

export function DeleteReaderAccount() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function removeAccount() {
    if (!window.confirm("Permanently delete this reader account and its saved poem list? This signs out all sessions.")) return;
    setBusy(true); setError("");
    const response = await fetch("/api/readers/me", { method: "DELETE", credentials: "same-origin" }).catch(() => null);
    if (response?.ok) router.push("/");
    else { setBusy(false); setError("The account could not be deleted. Please try again."); }
  }
  return <div className="reader-account-delete"><button className="button secondary" type="button" disabled={busy} onClick={removeAccount}>{busy ? "Deleting…" : "Delete reader account"}</button><p role="status">{error}</p></div>;
}

export function PasswordResetRequest() {
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    try {
      const response = await fetch("/api/readers/reset", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ email }) });
      if (!response.ok) throw new Error("failed");
      setMessage("If a verified account uses that address, password reset instructions will be sent.");
    } catch { setMessage("The request could not be completed. Please try again."); }
  }
  return <form className="account-form" onSubmit={submit}><label>Email address<input type="email" name="email" autoComplete="email" required /></label><button className="button secondary" type="submit">Send reset link</button><p aria-live="polite">{message}</p></form>;
}

export function CompletePasswordReset() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("Checking reset link…");
  const [ready, setReady] = useState(false);
  const started = useRef(false);
  useEffect(() => { if (started.current) return; started.current = true; queueMicrotask(() => { const found = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? ""; window.history.replaceState(null, "", window.location.pathname); setToken(found); setReady(Boolean(found)); setMessage(found ? "Choose a new password. Other reader sessions will be signed out." : "This reset link is missing or incomplete."); }); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    const response = await fetch("/api/readers/reset/complete", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ token, password }) });
    if (response.ok) { setReady(false); setMessage("Password changed. Please sign in again."); router.push("/account/login"); }
    else setMessage("This link is invalid, expired, or already used. Request another reset link.");
  }
  return <><p role="status">{message}</p>{ready && <form className="account-form" onSubmit={submit}><label>New password<input type="password" name="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label><button className="button primary" type="submit">Change password</button></form>}</>;
}
