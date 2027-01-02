"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { parseAnalyticsColumnOrder, parseAnalyticsColumnPreference } from "@/lib/analytics-columns";

type VisitorRow = { key: string; cells: string[]; href: string };
type SortKey = "reference" | "firstSeenAt" | "lastSeenAt" | "countryCode" | "deviceType" | "browser" | "operatingSystem";
const sortableColumns: Array<{ index: number; key: SortKey; label: string }> = [
  { index: 0, key: "reference", label: "Visitor reference" },
  { index: 2, key: "firstSeenAt", label: "First seen" },
  { index: 3, key: "lastSeenAt", label: "Last activity" },
  { index: 4, key: "countryCode", label: "Country" },
  { index: 5, key: "deviceType", label: "Device" },
  { index: 6, key: "browser", label: "Browser" },
  { index: 7, key: "operatingSystem", label: "Operating system" },
];

export function AnalyticsVisitorColumns({ headers, rows, currentSort, direction, query }: { headers: string[]; rows: VisitorRow[]; currentSort: SortKey; direction: "asc" | "desc"; query: Partial<Record<"range" | "from" | "to" | "q" | "country" | "device" | "browser" | "online", string>> }) {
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
  const sortHref = (key: SortKey) => {
    const nextDirection = currentSort === key ? direction === "asc" ? "desc" : "asc" : key === "firstSeenAt" || key === "lastSeenAt" ? "desc" : "asc";
    const params = new URLSearchParams({ page: "1", range: query.range ?? "30d", sort: key, direction: nextDirection });
    for (const name of ["from", "to", "q", "country", "device", "browser", "online"] as const) if (query[name]) params.set(name, query[name]!);
    return `/admin/analytics/visitors?${params}`;
  };
  const sortLink = (item: (typeof sortableColumns)[number]) => <Link href={sortHref(item.key)} aria-label={`Sort visitor by ${item.label}`} aria-current={currentSort === item.key ? "true" : undefined}>{item.label}{currentSort === item.key ? direction === "asc" ? " · ascending" : " · descending" : ""}</Link>;

  return <div className="analytics-visitor-columns">
    <nav className="analytics-mobile-sort" aria-label="Sort visitor records"><span>Sort results:</span>{sortableColumns.map((item) => <span key={item.key}>{sortLink(item)}</span>)}</nav>
    <details className="analytics-column-picker"><summary>Choose and order table columns</summary><div role="group" aria-label="Visible visitor table columns">{order.map((index, position) => <div className="analytics-column-option" key={headers[index]}><label><input type="checkbox" checked={visible.includes(index)} disabled={visible.length === 1 && visible.includes(index)} onChange={() => toggle(index)} />{headers[index]}</label><div><button className="button secondary compact" type="button" aria-label={`Move ${headers[index]} up`} disabled={position === 0} onClick={() => move(index, -1)}>Move up</button><button className="button secondary compact" type="button" aria-label={`Move ${headers[index]} down`} disabled={position === order.length - 1} onClick={() => move(index, 1)}>Move down</button></div></div>)}</div></details>
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{displayed.map((index) => { const item = sortableColumns.find((candidate) => candidate.index === index); const ariaSort = item && currentSort === item.key ? direction === "asc" ? "ascending" : "descending" : "none"; return <th key={headers[index]} scope="col" aria-sort={ariaSort}>{item ? sortLink(item) : headers[index]}</th>; })}</tr></thead><tbody>{rows.map((row) => <tr key={row.key}>{displayed.map((index) => <td key={`${row.key}:${index}`}>{index === 0 ? <Link className="text-link" href={row.href}>{row.cells[index]}</Link> : row.cells[index]}</td>)}</tr>)}</tbody></table></div>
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
