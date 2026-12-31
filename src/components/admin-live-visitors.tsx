"use client";

import { useEffect, useState } from "react";

type LivePayload = { generatedAt: string; online60Seconds: number; online5Minutes: number; visitors: Array<{ sessionId: string; sessionReference: string; visitorReference: string; lastActiveAt: string; startedAt: string; countryCode: string | null; deviceType: string | null; browser: string | null; operatingSystem: string | null; page: { title: string; path: string; activeSeconds: number; maxScrollPercent: number } | null }> };

export function AdminLiveVisitors() {
  const [data, setData] = useState<LivePayload | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const response = await fetch("/api/admin/analytics/live", { cache: "no-store", credentials: "same-origin" });
        if (!response.ok) throw new Error("live analytics unavailable");
        const next = await response.json() as LivePayload;
        if (active) { setData(next); setError(false); }
      } catch { if (active) setError(true); }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const time = (value: string) => new Intl.DateTimeFormat("en-CA", { timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(value));
  return <>
    <div className="analytics-metrics"><article className="analytics-metric"><span>Active in last minute</span><strong>{data?.online60Seconds ?? "—"}</strong><small>Session heartbeat within 60 seconds</small></article><article className="analytics-metric"><span>Active in last five minutes</span><strong>{data?.online5Minutes ?? "—"}</strong><small>Approximate online window</small></article><article className="analytics-metric"><span>Refresh interval</span><strong>10 sec</strong><small>Private admin API · no-store</small></article></div>
    <section className="panel analytics-panel"><div className="analytics-panel-title"><div><h3>Current sessions</h3><p>{data ? `Updated ${time(data.generatedAt)} · America/Toronto` : "Loading consented live sessions…"}</p></div><span className="status-pill"><span className="status-dot" />{error ? "Update unavailable" : "Live"}</span></div>{error ? <div className="analytics-empty"><strong>Live updates could not be loaded</strong><span>Check administrator access and retry after a moment.</span></div> : !data?.visitors.length ? <div className="analytics-empty"><strong>No active visitors</strong><span>Only accepted analytics sessions can appear. Visitors expire from this view after five minutes of inactivity.</span></div> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Visitor</th><th>Current page</th><th>Location</th><th>Device</th><th>Session began</th><th>Last activity</th><th>Page progress</th></tr></thead><tbody>{data.visitors.map((visitor) => <tr key={visitor.sessionId}><td>{visitor.visitorReference}<small>{visitor.sessionReference}</small></td><td>{visitor.page ? <><span>{visitor.page.title}</span><small><code>{visitor.page.path}</code></small></> : "Unknown"}</td><td>{visitor.countryCode ?? "Unknown"}</td><td>{visitor.deviceType ?? "Unknown"}<small>{[visitor.browser, visitor.operatingSystem].filter(Boolean).join(" · ")}</small></td><td>{time(visitor.startedAt)}</td><td>{time(visitor.lastActiveAt)}</td><td>{visitor.page ? `${visitor.page.maxScrollPercent}% · ${visitor.page.activeSeconds}s active` : "Unknown"}</td></tr>)}</tbody></table></div>}</section>
    <p className="analytics-footnote">“Active” means the browser sent a recent heartbeat; this does not prove the person is currently reading. Geographic location is not collected. Detailed activity is retained for up to 90 days.</p>
  </>;
}
