"use client";

import { useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";

export function MediaUploadForm() {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const input = useRef<HTMLInputElement>(null);
  function selectFiles(selected: FileList | File[]) {
    const next = Array.from(selected).slice(0, 10);
    setFiles(next);
    const totalBytes = next.reduce((total, file) => total + file.size, 0);
    setStatus(selected.length > 10 ? "Choose up to 10 images at a time." : totalBytes > 32 * 1024 * 1024 ? "The selected batch must be no larger than 32 MiB total." : "");
    if (input.current) input.current.value = "";
  }
  function dropFiles(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    if (!busy && event.dataTransfer.files.length) selectFiles(event.dataTransfer.files);
  }
  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!files.length) { setStatus("Choose a PNG, JPEG, or WebP image first."); return; }
    if (files.reduce((total, file) => total + file.size, 0) > 32 * 1024 * 1024) { setStatus("The selected batch must be no larger than 32 MiB total."); return; }
    setBusy(true); setStatus("");
    let uploaded = 0;
    try {
      for (const file of files) {
        const form = new FormData();
        form.set("file", file);
        const response = await fetch("/api/admin/media", { method: "POST", body: form, credentials: "same-origin" });
        const data = await response.json().catch(() => ({})) as { error?: string };
        if (!response.ok) {
          const reason = data.error === "unsupported_image_type" ? "Choose PNG, JPEG, or WebP files." : data.error === "file_too_large" || data.error === "file_too_large_or_missing" ? "Each image must be no larger than 8 MiB." : "One image could not be uploaded.";
          setStatus(`${uploaded} of ${files.length} images uploaded. ${reason} The remaining files stay selected for retry.`);
          setFiles(files.slice(uploaded));
          if (uploaded) router.refresh();
          return;
        }
        uploaded += 1;
      }
      setFiles([]);
      setStatus(uploaded === 1 ? "Image uploaded." : `${uploaded} images uploaded.`);
      router.refresh();
    } catch { setStatus(`${uploaded} of ${files.length} images uploaded. The connection stopped; remaining files stay selected for retry.`); setFiles(files.slice(uploaded)); if (uploaded) router.refresh(); }
    finally { setBusy(false); }
  }
  return <form className="panel form-stack media-upload-form" onSubmit={upload}><h3>Upload images</h3><p>PNG, JPEG, and WebP only · maximum 8 MiB each, 32 MiB per batch · up to 10 at a time. Images are stored on the Poems host, never in Git.</p><p>Camera, location, and other embedded image metadata are removed during processing. Add public-facing alternative text and captions in the library after upload.</p><label className="media-drop-zone" onDragOver={(event) => { event.preventDefault(); }} onDrop={dropFiles}>Choose images or drop them here<input ref={input} name="file" type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={busy} onChange={(event) => { if (event.currentTarget.files?.length) selectFiles(event.currentTarget.files); }} /></label>{files.length ? <ul className="media-upload-selection" aria-label="Selected images">{files.map((file, index) => <li key={`${file.name}:${file.size}:${file.lastModified}:${index}`}><span>{file.name} · {(file.size / 1024).toFixed(0)} KiB</span><button className="text-button" type="button" disabled={busy} aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, currentIndex) => currentIndex !== index))}>Remove</button></li>)}</ul> : null}<button className="button" type="submit" disabled={busy}>{busy ? "Uploading…" : files.length > 1 ? `Upload ${files.length} images` : "Upload image"}</button>{status ? <p role="status">{status}</p> : null}</form>;
}
