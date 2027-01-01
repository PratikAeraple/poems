"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

type VisitorRow = { key: string; cells: string[]; href: string };

export function AnalyticsVisitorColumns({ headers, rows }: { headers: string[]; rows: VisitorRow[] }) {
  const rawPreference = useSyncExternalStore(subscribe, readPreference, () => null);
  const visible = parsePreference(rawPreference, headers.length) ?? headers.map((_, index) => index);

  function toggle(index: number) {
    const next = visible.includes(index) ? visible.filter((item) => item !== index) : [...visible, index].sort((a, b) => a - b);
    if (!next.length) return;
    try {
      localStorage.setItem("poems:analytics-visitor-columns:v1", JSON.stringify(next));
      window.dispatchEvent(new Event("poems-analytics-columns-change"));
    } catch { /* The table remains usable when browser storage is unavailable. */ }
  }

  return <div className="analytics-visitor-columns">
    <details className="analytics-column-picker"><summary>Choose table columns</summary><div role="group" aria-label="Visible visitor table columns">{headers.map((header, index) => <label key={header}><input type="checkbox" checked={visible.includes(index)} disabled={visible.length === 1 && visible.includes(index)} onChange={() => toggle(index)} />{header}</label>)}</div></details>
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{headers.map((header, index) => visible.includes(index) ? <th key={header} scope="col">{header}</th> : null)}</tr></thead><tbody>{rows.map((row) => <tr key={row.key}>{row.cells.map((cell, index) => visible.includes(index) ? <td key={`${row.key}:${index}`}>{index === 0 ? <Link className="text-link" href={row.href}>{cell}</Link> : cell}</td> : null)}</tr>)}</tbody></table></div>
  </div>;
}

function parsePreference(raw: string | null, columnCount: number) {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return null;
    const valid = [...new Set(value.filter((item): item is number => Number.isInteger(item) && item >= 0 && item < columnCount))];
    return valid.length ? valid : null;
  } catch {
    return null;
  }
}

function readPreference() {
  try { return localStorage.getItem("poems:analytics-visitor-columns:v1"); } catch { return null; }
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("poems-analytics-columns-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("poems-analytics-columns-change", callback);
  };
}
