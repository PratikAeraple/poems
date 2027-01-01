"use client";

import { useState } from "react";
import { trendCoordinates, type TrendPoint } from "@/lib/analytics-chart";

export function AnalyticsTrendChart({ points }: { points: TrendPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const plotted = trendCoordinates(points);
  const selected = active === null ? null : plotted[active] ?? null;
  if (!plotted.length) return <div className="analytics-empty"><strong>Nothing recorded yet</strong><span>Visitors who accept optional analytics will appear here.</span></div>;
  const line = plotted.map((point) => `${point.x},${point.y}`).join(" ");
  const sessionsLine = plotted.filter((point) => point.sessionsY !== undefined).map((point) => `${point.x},${point.sessionsY}`).join(" ");
  const first = plotted[0];
  const last = plotted.at(-1)!;
  const peak = plotted.reduce((best, point) => point.value > best.value ? point : best, plotted[0]);
  const sessionPeak = plotted.reduce((best, point) => (point.sessions ?? 0) > (best.sessions ?? 0) ? point : best, plotted[0]);
  const hasSessions = plotted.some((point) => point.sessionsY !== undefined);
  const maximum = Math.max(1, ...plotted.flatMap((point) => [point.value, point.sessions ?? 0]));
  return <div className="analytics-trend-wrap">
    <p className="analytics-trend-summary">{plotted.length} recorded dates · peak {peak.value} page views on {peak.label}{hasSessions ? ` · peak ${sessionPeak.sessions ?? 0} sessions on ${sessionPeak.label}` : ""}</p>
    <svg className="analytics-trend" viewBox="0 0 720 220" role="group" aria-label={`Recorded page views${hasSessions ? " and sessions" : ""} over ${plotted.length} dates. Peak ${peak.value} page views on ${peak.label}${hasSessions ? `; peak ${sessionPeak.sessions ?? 0} sessions on ${sessionPeak.label}` : ""}.`}>
      {[0, 1, 2, 3].map((index) => {
        const y = 18 + index * (174 / 3);
        const value = Math.round(maximum * (1 - index / 3));
        return <g key={index}><line className="analytics-trend-grid" x1="34" x2="708" y1={y} y2={y} /><text className="analytics-trend-axis" x="27" y={y + 3} textAnchor="end">{value}</text></g>;
      })}
      <polyline className="analytics-trend-line" points={line} />
      {hasSessions ? <polyline className="analytics-trend-line analytics-trend-line-secondary" points={sessionsLine} /> : null}
      {plotted.map((point, index) => <circle key={`${point.label}-${index}`} className={`analytics-trend-point${active === index ? " is-active" : ""}`} cx={point.x} cy={point.y} r={active === index ? 5 : 3.5} tabIndex={0} role="button" aria-label={`${point.label}: ${point.value} page views${point.sessions === undefined ? "" : `, ${point.sessions} sessions`}`} onFocus={() => setActive(index)} onBlur={() => setActive(null)} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)} onClick={() => setActive(active === index ? null : index)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setActive(active === index ? null : index); } }} />)}
      <text className="analytics-trend-axis" x="34" y="210">{first.label}</text>{plotted.length > 1 ? <text className="analytics-trend-axis" x="708" y="210" textAnchor="end">{last.label}</text> : null}
    </svg>
    <div className="analytics-trend-legend"><span><i aria-hidden="true" />Page views</span>{hasSessions ? <span className="is-secondary"><i aria-hidden="true" />Sessions</span> : null}</div>
    <div className="analytics-trend-readout" aria-live="polite">{selected ? <><strong>{selected.label}</strong><span>{selected.value} page {selected.value === 1 ? "view" : "views"}{selected.sessions === undefined ? "" : ` · ${selected.sessions} ${selected.sessions === 1 ? "session" : "sessions"}`}</span></> : <span>Focus or point to a chart dot to inspect its recorded counts.</span>}</div>
    <details className="analytics-trend-data"><summary>View daily values as a table</summary><div className="admin-table-wrap"><table className="admin-table"><caption className="sr-only">Daily recorded page views and sessions</caption><thead><tr><th scope="col">Toronto date</th><th scope="col">Page views</th>{hasSessions ? <th scope="col">Sessions</th> : null}</tr></thead><tbody>{plotted.map((point) => <tr key={point.label}><td>{point.label}</td><td>{point.value}</td>{hasSessions ? <td>{point.sessions ?? 0}</td> : null}</tr>)}</tbody></table></div></details>
  </div>;
}
