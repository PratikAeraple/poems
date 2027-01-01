"use client";

import { useEffect } from "react";

export function WritingRecoveryClear({ poemId }: { poemId: string }) {
  useEffect(() => {
    try {
      for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
        const key = sessionStorage.key(index);
        if (key === "poems:writing:new" || key?.startsWith(`poems:writing:edit:${poemId}:`)) sessionStorage.removeItem(key);
      }
    } catch { /* Storage may be disabled. */ }
  }, [poemId]);
  return null;
}
