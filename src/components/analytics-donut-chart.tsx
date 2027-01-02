"use client";

import { useState } from "react";

const colors = ["#7c3aed", "#2563eb", "#0891b2", "#16a34a", "#d97706", "#dc2626", "#9333ea", "#475569"];

export function AnalyticsDonutChart({ title, items, unit }: { title: string; items: Array<{ label: string; value: number }>; unit: string }) {
  const [active, setActive] = useState<number | null>(null);
  const visible = items.filter((item) => Number.isFinite(item.value) && item.value > 0).sort((a, b) => b.value - a.value).slice(0, colors.length);
  const total = visible.reduce((sum, item) => sum + item.value, 0);
  const circumference = 2 * Math.PI * 70;
  const segments = visible.reduce<Array<{ label: string; value: number; offset: number; length: number }>>((result, item) => {
    const offset = result.length ? result[result.length - 1].offset + result[result.length - 1].length : 0;
    result.push({ ...item, offset, length: item.value / total * circumference });
    return result;
  }, []);
  const summary = visible.length ? visible.map((item) => `${item.label}: ${item.value}`).join("; ") : "No recorded data in this period";
  return <section className="panel analytics-panel analytics-donut-panel"><div className="analytics-panel-title"><div><h3>{title}</h3><p>Share of the displayed categories; only measured records are included.</p></div></div>{total ? <div className="analytics-donut-layout"><svg className="analytics-donut-chart" viewBox="0 0 220 220" role="group" aria-label={`${title}. ${summary}`}>
    <circle cx="110" cy="110" r="70" fill="none" stroke="var(--line)" strokeWidth="22" />
    {segments.map((item, index) => <circle key={`${item.label}:${index}`} role="button" tabIndex={0} aria-label={`${item.label}: ${item.value} ${unit}, ${Math.round(item.value / total * 100)}%`} aria-pressed={active === index} cx="110" cy="110" r="70" fill="none" stroke={colors[index]} strokeWidth="22" strokeDasharray={`${item.length} ${circumference - item.length}`} strokeDashoffset={-item.offset} transform="rotate(-90 110 110)" onFocus={() => setActive(index)} onBlur={() => setActive(null)} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)} onClick={() => setActive(active === index ? null : index)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setActive(active === index ? null : index); } }} />)}
    <text x="110" y="104" textAnchor="middle" className="analytics-donut-total">{active === null ? total : visible[active]?.value}</text><text x="110" y="124" textAnchor="middle" className="analytics-donut-caption">{active === null ? unit : visible[active]?.label}</text>
  </svg><ul className="analytics-donut-legend">{visible.map((item, index) => <li key={`${item.label}:${index}`}><span style={{ background: colors[index] }} aria-hidden="true" /><span>{item.label}</span><strong>{item.value}</strong></li>)}</ul></div> : <div className="analytics-empty"><strong>No recorded data</strong><span>Activity before analytics consent is not reconstructed.</span></div>}<p className="analytics-trend-readout" aria-live="polite">{active === null ? `${total} recorded ${unit}` : `${visible[active]?.label}: ${visible[active]?.value} ${unit}`}</p><details className="analytics-trend-data"><summary>View values as a table</summary><div className="admin-table-wrap"><table className="admin-table"><caption className="sr-only">{title} recorded values</caption><thead><tr><th scope="col">Category</th><th scope="col">Recorded {unit}</th></tr></thead><tbody>{visible.map((item) => <tr key={item.label}><td>{item.label}</td><td>{item.value}</td></tr>)}</tbody></table></div></details></section>;
}
