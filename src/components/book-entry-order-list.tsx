"use client";

import { useRef, useState, useTransition, type DragEvent, type ReactNode } from "react";
import { reorderBookEntryAction } from "@/app/admin/actions";
import styles from "./book-entry-order-list.module.css";

export function BookEntryOrderList({ children }: { children: ReactNode }) {
  const draggedId = useRef<string | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const itemFrom = (target: EventTarget | null) => target instanceof HTMLElement ? target.closest<HTMLElement>("li[data-book-entry-id]") : null;
  const onDragStart = (event: DragEvent<HTMLOListElement>) => {
    const item = itemFrom(event.target);
    if (!item || !(event.target instanceof HTMLElement) || !event.target.closest(".book-entry-drag-handle")) { event.preventDefault(); return; }
    draggedId.current = item.dataset.bookEntryId ?? null;
    event.dataTransfer.effectAllowed = "move";
    if (draggedId.current) event.dataTransfer.setData("text/plain", draggedId.current);
    setMessage("Reordering manuscript poems.");
  };
  const onDrop = (event: DragEvent<HTMLOListElement>) => {
    const target = itemFrom(event.target);
    const sourceId = draggedId.current ?? event.dataTransfer.getData("text/plain");
    const targetId = target?.dataset.bookEntryId;
    if (!sourceId || !targetId || sourceId === targetId) return;
    event.preventDefault();
    const formData = new FormData();
    formData.set("entryId", sourceId);
    formData.set("targetEntryId", targetId);
    startTransition(async () => {
      try { await reorderBookEntryAction(formData); }
      catch { setMessage("Could not save the new order. Reload and try again."); }
    });
  };
  return <>
    <ol className={`book-entry-list ${styles.list}`} onDragStart={onDragStart} onDragOver={(event) => { if (itemFrom(event.target)) event.preventDefault(); }} onDrop={onDrop} onDragEnd={() => { draggedId.current = null; }} aria-busy={pending}>
      {children}
    </ol>
    <p className="sr-only" role="status" aria-live="polite">{message}</p>
  </>;
}
