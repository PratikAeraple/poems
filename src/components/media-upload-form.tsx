"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MediaUploadForm() {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = (new FormData(form).get("file"));
    if (!(file instanceof File) || !file.size) { setStatus("Choose a PNG, JPEG, or WebP image first."); return; }
    setBusy(true); setStatus("");
    try {
      const response = await fetch("/api/admin/media", { method: "POST", body: new FormData(form), credentials: "same-origin" });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Upload failed");
      form.reset(); setStatus("Image uploaded."); router.refresh();
    } catch (error) { setStatus(error instanceof Error ? error.message : "Upload failed."); }
    finally { setBusy(false); }
  }
  return <form className="panel form-stack media-upload-form" onSubmit={upload}><h3>Upload an image</h3><p>PNG, JPEG, and WebP only · maximum 8 MiB. Images are stored on the Poems host, never in Git.</p><p>Camera, location, and other embedded image metadata are removed during processing. Add public-facing alternative text and captions in the library after upload.</p><label>Image file<input required name="file" type="file" accept="image/png,image/jpeg,image/webp" /></label><button className="button" type="submit" disabled={busy}>{busy ? "Uploading…" : "Upload image"}</button>{status ? <p role="status">{status}</p> : null}</form>;
}
