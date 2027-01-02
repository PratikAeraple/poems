"use client";

import { useMemo, useState } from "react";
import { AnalyticsBreakdownChart } from "@/components/analytics-breakdown-chart";

export function CampaignLinkBuilder({ baseUrl, savedCampaigns }: { baseUrl: string; savedCampaigns: Array<{ id: string; name: string; url: string; visits: number; previousVisits: number | null; comparison: string; pages: number; activeSeconds: number; createdAt: string }> }) {
  const [path, setPath] = useState("/");
  const [source, setSource] = useState("instagram");
  const [medium, setMedium] = useState("story");
  const [campaign, setCampaign] = useState("");
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const value = useMemo(() => {
    const safePath = path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") ? path.split(/[?#]/, 1)[0] : "/";
    const url = new URL(safePath, baseUrl);
    for (const [key, entry] of [["utm_source", source], ["utm_medium", medium], ["utm_campaign", campaign]] as const) if (/^[\p{L}\p{N}._ -]{1,80}$/u.test(entry.trim())) url.searchParams.set(key, entry.trim());
    return url.toString();
  }, [baseUrl, path, source, medium, campaign]);
  async function copy() { try { await navigator.clipboard.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); } }
  async function save() {
    setSaving(true); setError(""); setSaved(false);
    try {
      const response = await fetch("/api/admin/analytics/campaigns", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: campaign, source, medium, campaign, targetPath: path }) });
      if (!response.ok) throw new Error("The campaign could not be saved. Check the campaign name, source, medium, and internal destination.");
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The campaign could not be saved. Try again.");
    } finally { setSaving(false); }
  }
  return <section className="panel analytics-panel">
    <h3>Campaign link builder</h3>
    <p>Campaign parameters are recorded only after a visitor accepts analytics. Do not place personal information in these public URLs.</p>
    <div className="campaign-fields">
      <label>Campaign name<input value={campaign} onChange={(event) => { setCampaign(event.target.value); setSaved(false); }} placeholder="spring-reading" /></label>
      <label>Internal destination<input value={path} onChange={(event) => { setPath(event.target.value); setSaved(false); }} placeholder="/poems/example" /></label>
      <label>Source<input value={source} onChange={(event) => { setSource(event.target.value); setSaved(false); }} placeholder="instagram" /></label>
      <label>Medium<input value={medium} onChange={(event) => { setMedium(event.target.value); setSaved(false); }} placeholder="story" /></label>
    </div>
    <div className="campaign-output"><code>{value}</code><button className="button secondary" type="button" onClick={() => void copy()}>{copied ? "Copied" : "Copy link"}</button><button className="button" type="button" disabled={saving || !campaign.trim()} onClick={() => void save()}>{saving ? "Saving…" : saved ? "Saved" : "Save campaign"}</button></div>
    {error ? <p className="analytics-consent-error" role="alert">{error}</p> : null}
    {saved ? <p className="analytics-footnote" role="status">Campaign saved. Its visit counts appear after opted-in visits use this link.</p> : null}
    <div className="campaign-saved"><h4>Saved campaigns</h4>{savedCampaigns.length ? <><AnalyticsBreakdownChart title="Campaign sessions" description="Retained consented sessions attributed to each saved campaign in the selected reporting period. Recent saved campaigns are shown." items={savedCampaigns.map((item) => ({ label: item.name, value: item.visits }))} unit="consented sessions" /><div className="analytics-list">{savedCampaigns.map((item) => <article className="analytics-list-row campaign-saved-row" key={item.id}><div><strong>{item.name}</strong><small>{item.createdAt} · {item.visits} consented sessions · {item.pages} page views · {campaignDuration(item.visits ? item.activeSeconds / item.visits : 0)} average active session</small><small className="campaign-comparison">{item.previousVisits === null ? "Previous-period comparison unavailable for this range" : `${item.previousVisits} previous-period sessions · ${item.comparison}`}</small><a href={item.url} className="campaign-saved-link">{item.url}</a></div></article>)}</div></> : <p className="analytics-footnote">No saved campaigns yet.</p>}<p className="analytics-footnote">Campaign details summarize retained consented sessions. Previous-period comparisons use an equal-length immediately preceding period and retained detailed data only. Older archived aggregates keep source totals but not campaign-level detail.</p></div>
  </section>;
}

function campaignDuration(seconds: number) {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  return `${Math.floor(safeSeconds / 60)}m ${safeSeconds % 60}s`;
}
