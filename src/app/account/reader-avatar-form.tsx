"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export function ReaderAvatarForm({ displayName, avatarVersion }: { displayName: string; avatarVersion: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const source = avatarVersion ? `/api/readers/me/avatar?version=${encodeURIComponent(avatarVersion)}` : null;

  async function upload() {
    const file = input.current?.files?.[0];
    if (!file) { setMessage("Choose an image to upload."); return; }
    setBusy(true); setMessage("");
    const form = new FormData();
    form.set("file", file);
    try {
      const response = await fetch("/api/readers/me/avatar", { method: "POST", credentials: "same-origin", body: form });
      if (!response.ok) { setMessage("The image could not be saved. Use a PNG, JPEG, or WebP under 2 MB and try again."); return; }
      if (input.current) input.current.value = "";
      setMessage("Profile photo updated.");
      router.refresh();
    } catch { setMessage("The image could not reach the site. Please try again."); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!window.confirm("Remove your profile photo?")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/readers/me/avatar", { method: "DELETE", credentials: "same-origin" });
      if (!response.ok) { setMessage("The profile photo could not be removed. Please try again."); return; }
      setMessage("Profile photo removed.");
      router.refresh();
    } catch { setMessage("The request could not reach the site. Please try again."); }
    finally { setBusy(false); }
  }

  return <div className="reader-avatar-form">
    {source ? <Image className="reader-avatar-preview" src={source} width={96} height={96} unoptimized alt={`${displayName}’s profile photo`} /> : <div className="reader-avatar-placeholder" aria-label="No profile photo selected">{displayName.trim().slice(0, 1).toLocaleUpperCase()}</div>}
    <div className="reader-avatar-controls"><label htmlFor="reader-avatar-file">Profile photo<input ref={input} id="reader-avatar-file" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} /></label><p className="field-help">PNG, JPEG, or WebP. Images are cropped square, optimized, and visible only to your signed-in account.</p><div className="reader-avatar-actions"><button className="button secondary" type="button" disabled={busy} onClick={() => void upload()}>{busy ? "Saving…" : "Save photo"}</button>{source ? <button className="text-button" type="button" disabled={busy} onClick={() => void remove()}>Remove photo</button> : null}</div><p className="account-feedback" role="status">{message}</p></div>
  </div>;
}
