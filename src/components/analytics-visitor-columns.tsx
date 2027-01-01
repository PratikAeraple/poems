"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { parseAnalyticsColumnOrder, parseAnalyticsColumnPreference } from "@/lib/analytics-columns";

type VisitorRow = { key: string; cells: string[]; href: string };

export function AnalyticsVisitorColumns({ headers, rows }: { headers: string[]; rows: VisitorRow[] }) {
  const rawPreference = useSyncExternalStore(subscribe, readPreference, () => null);
  const [rawVisible, rawOrder] = (rawPreference ?? "\u0000").split("\u0000");
  const visible = parseAnalyticsColumnPreference(rawVisible || null, headers.length) ?? headers.map((_, index) => index);
  const order = parseAnalyticsColumnOrder(rawOrder || null, headers.length);

  function toggle(index: number) {
    const next = visible.includes(index) ? visible.filter((item) => item !== index) : [...visible, index].sort((a, b) => a - b);
    if (!next.length) return;
    try {
      localStorage.setItem("poems:analytics-visitor-columns:v1", JSON.stringify(next));
      window.dispatchEvent(new Event("poems-analytics-columns-change"));
    } catch { /* The table remains usable when browser storage is unavailable. */ }
  }

  function move(index: number, direction: -1 | 1) {
    const position = order.indexOf(index);
    const target = position + direction;
    if (position < 0 || target < 0 || target >= order.length) return;
    const next = [...order];
    [next[position], next[target]] = [next[target], next[position]];
    try {
      localStorage.setItem("poems:analytics-visitor-order:v1", JSON.stringify(next));
      window.dispatchEvent(new Event("poems-analytics-columns-change"));
    } catch { /* The default server order remains usable when storage is unavailable. */ }
  }

  const displayed = order.filter((index) => visible.includes(index));

  return <div className="analytics-visitor-columns">
    <details className="analytics-column-picker"><summary>Choose and order table columns</summary><div role="group" aria-label="Visible visitor table columns">{order.map((index, position) => <div className="analytics-column-option" key={headers[index]}><label><input type="checkbox" checked={visible.includes(index)} disabled={visible.length === 1 && visible.includes(index)} onChange={() => toggle(index)} />{headers[index]}</label><div><button className="button secondary compact" type="button" aria-label={`Move ${headers[index]} up`} disabled={position === 0} onClick={() => move(index, -1)}>Move up</button><button className="button secondary compact" type="button" aria-label={`Move ${headers[index]} down`} disabled={position === order.length - 1} onClick={() => move(index, 1)}>Move down</button></div></div>)}</div></details>
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{displayed.map((index) => <th key={headers[index]} scope="col">{headers[index]}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.key}>{displayed.map((index) => <td key={`${row.key}:${index}`}>{index === 0 ? <Link className="text-link" href={row.href}>{row.cells[index]}</Link> : row.cells[index]}</td>)}</tr>)}</tbody></table></div>
  </div>;
}

function readPreference() {
  try { return `${localStorage.getItem("poems:analytics-visitor-columns:v1") ?? ""}\u0000${localStorage.getItem("poems:analytics-visitor-order:v1") ?? ""}`; } catch { return null; }
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("poems-analytics-columns-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("poems-analytics-columns-change", callback);
  };
}
