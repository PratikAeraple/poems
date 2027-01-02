"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MediaTransformForm({ id }: { id: string }) {
  const router = useRouter();
  const [crop, setCrop] = useState("original");
  const [targetWidth, setTargetWidth] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function transform(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch(`/api/admin/media/${encodeURIComponent(id)}/transform`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ crop, targetWidth: targetWidth ? Number(targetWidth) : null }),
      });
      const payload = await response.json() as { error?: string; name?: string };
      if (!response.ok || !payload.name) throw new Error(payload.error === "image_transform_failed" ? "Image processing failed. The source image was not changed." : "The edited copy could not be created.");
      setStatus(`Created a private copy: ${payload.name}. The source image is unchanged.`);
      router.refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The edited copy could not be created.");
    } finally { setBusy(false); }
  }
  return <form className="media-transform-form" onSubmit={transform}>
    <h4>Create an edited copy</h4>
    <p className="field-hint">Center crop and resize are applied to a new private image; existing poems and the source file stay unchanged.</p>
    <div className="form-row">
      <label>Crop preset<select aria-label="Media crop preset" value={crop} onChange={(event) => setCrop(event.target.value)}><option value="original">Keep original framing</option><option value="square">Square · 1:1</option><option value="portrait">Portrait · 4:5</option><option value="landscape">Landscape · 16:9</option></select></label>
      <label>Maximum output width<select aria-label="Media output width" value={targetWidth} onChange={(event) => setTargetWidth(event.target.value)}><option value="">Keep source size</option><option value="800">800 px</option><option value="1200">1200 px</option><option value="1600">1600 px</option><option value="2400">2400 px</option></select></label>
    </div>
    <button className="button secondary" type="submit" disabled={busy}>{busy ? "Processing…" : "Create transformed copy"}</button>
    {status ? <p role="status" className={status.startsWith("Created") ? "comment-success" : "form-error"}>{status}</p> : null}
  </form>;
}
