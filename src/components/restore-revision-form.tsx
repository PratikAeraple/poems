"use client";

import { restorePoemRevisionAction } from "@/app/admin/actions";

export function RestoreRevisionForm({ poemId, revisionId, expectedUpdatedAt }: { poemId: string; revisionId: string; expectedUpdatedAt: string }) {
  return <form action={restorePoemRevisionAction} onSubmit={(event) => { if (!window.confirm("Restore this saved version as the current writing? This creates a new revision and keeps the current version in history.")) event.preventDefault(); }}>
    <input type="hidden" name="id" value={poemId} /><input type="hidden" name="revisionId" value={revisionId} /><input type="hidden" name="expectedUpdatedAt" value={expectedUpdatedAt} />
    <button className="button secondary" type="submit">Restore this version</button>
  </form>;
}
