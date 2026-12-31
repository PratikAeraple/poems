"use client";

import { useMemo, useState } from "react";

export function CampaignLinkBuilder() {
  const [path, setPath] = useState("/");
  const [source, setSource] = useState("instagram");
  const [medium, setMedium] = useState("story");
  const [campaign, setCampaign] = useState("");
  const [copied, setCopied] = useState(false);
  const value = useMemo(() => {
    const safePath = path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") ? path.split(/[?#]/, 1)[0] : "/";
    const url = new URL(safePath, typeof window === "undefined" ? "https://poems.brutehack.com" : window.location.origin);
    for (const [key, entry] of [["utm_source", source], ["utm_medium", medium], ["utm_campaign", campaign]] as const) if (/^[\p{L}\p{N}._ -]{1,80}$/u.test(entry.trim())) url.searchParams.set(key, entry.trim());
    return url.toString();
  }, [path, source, medium, campaign]);
  async function copy() { try { await navigator.clipboard.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); } }
  return <section className="panel analytics-panel"><h3>Campaign link builder</h3><p>Campaign parameters are recorded only after a visitor accepts analytics. Do not place personal information in these public URLs.</p><div className="campaign-fields"><label>Internal destination<input value={path} onChange={(event) => setPath(event.target.value)} placeholder="/poems/example" /></label><label>Source<input value={source} onChange={(event) => setSource(event.target.value)} placeholder="instagram" /></label><label>Medium<input value={medium} onChange={(event) => setMedium(event.target.value)} placeholder="story" /></label><label>Campaign<input value={campaign} onChange={(event) => setCampaign(event.target.value)} placeholder="spring-reading" /></label></div><div className="campaign-output"><code>{value}</code><button className="button secondary" type="button" onClick={() => void copy()}>{copied ? "Copied" : "Copy link"}</button></div></section>;
}
