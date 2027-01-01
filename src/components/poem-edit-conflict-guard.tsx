"use client";

import { useEffect, useState } from "react";

export function PoemEditConflictGuard({ poemId }: { poemId: string }) {
  const [message, setMessage] = useState("");
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    const form = document.querySelector<HTMLFormElement>("#poem-edit-form");
    if (!form) return;
    const submit = async (event: SubmitEvent) => {
      if (form.dataset.revisionChecked === "true") {
        delete form.dataset.revisionChecked;
        return;
      }
      event.preventDefault();
      if (form.dataset.revisionChecking === "true") return;
      const expectedUpdatedAt = form.querySelector<HTMLInputElement>('input[name="expectedUpdatedAt"]')?.value;
      if (!expectedUpdatedAt) { setMessage("The saved revision could not be checked. Reload before saving."); return; }
      form.dataset.revisionChecking = "true";
      setChecking(true);
      setMessage("");
      try {
        const response = await fetch(`/api/admin/poems/${encodeURIComponent(poemId)}/edit-check`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedUpdatedAt }) });
        if (response.status === 409) {
          setMessage("This poem changed in another session. Your edits are still here. Copy any new writing, then reload and reconcile before saving.");
          return;
        }
        if (!response.ok) {
          setMessage("The latest revision could not be checked. Your edits are still here; retry or reload before saving.");
          return;
        }
        form.dataset.revisionChecked = "true";
        form.requestSubmit(event.submitter instanceof HTMLElement ? event.submitter as HTMLButtonElement : undefined);
      } catch {
        setMessage("The latest revision could not be checked. Your edits are still here; check your connection and retry.");
      } finally {
        delete form.dataset.revisionChecking;
        setChecking(false);
      }
    };
    form.addEventListener("submit", submit);
    return () => form.removeEventListener("submit", submit);
  }, [poemId]);
  return message ? <div className="edit-conflict-alert" role="alert"><p>{message}</p><button type="button" className="button secondary" disabled={checking} onClick={() => window.location.reload()}>Reload latest version</button></div> : null;
}
