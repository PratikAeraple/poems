"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

type Widget = { id: string; title: string; content: ReactNode };
type Preference = { order: string[]; hidden: string[] };

export function normalizeDashboardWidgetPreference(value: unknown, ids: string[]): Preference {
  const raw = value && typeof value === "object" ? value as Partial<Preference> : {};
  const allowed = new Set(ids);
  const order = Array.isArray(raw.order) ? raw.order.filter((id): id is string => typeof id === "string" && allowed.has(id)) : [];
  return { order: [...new Set([...order, ...ids])], hidden: Array.isArray(raw.hidden) ? [...new Set(raw.hidden.filter((id): id is string => typeof id === "string" && allowed.has(id)))] : [] };
}

export function DashboardWidgets({ adminId, widgets }: { adminId: string; widgets: Widget[] }) {
  const ids = useMemo(() => widgets.map((widget) => widget.id), [widgets]);
  const storageKey = `poems:dashboard-widgets:v1:${adminId}`;
  const [preference, setPreference] = useState<Preference>({ order: ids, hidden: [] });
  const [ready, setReady] = useState(false);
  const [customizing, setCustomizing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw && raw.length <= 12_000) setPreference(normalizeDashboardWidgetPreference(JSON.parse(raw), ids));
      } catch { setPreference({ order: ids, hidden: [] }); }
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [ids, storageKey]);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify(preference)); } catch { /* Layout preferences are optional. */ }
  }, [preference, ready, storageKey]);

  const byId = new Map(widgets.map((widget) => [widget.id, widget]));
  const ordered = preference.order.map((id) => byId.get(id)).filter((widget): widget is Widget => Boolean(widget));
  function move(id: string, delta: -1 | 1) {
    const index = preference.order.indexOf(id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= preference.order.length) return;
    const order = [...preference.order];
    [order[index], order[target]] = [order[target]!, order[index]!];
    setPreference({ ...preference, order });
  }
  function toggle(id: string) {
    setPreference({ ...preference, hidden: preference.hidden.includes(id) ? preference.hidden.filter((item) => item !== id) : [...preference.hidden, id] });
  }

  return <div className="dashboard-widget-manager">
    <div className="dashboard-widget-toolbar"><button className="button secondary" type="button" aria-expanded={customizing} aria-controls="dashboard-widget-settings" onClick={() => setCustomizing((open) => !open)}>{customizing ? "Done customizing" : "Customize dashboard"}</button></div>
    {customizing ? <section className="panel dashboard-widget-settings" id="dashboard-widget-settings" aria-label="Dashboard widget settings"><div className="panel-title-row"><div><h3>Dashboard layout</h3><p>Changes are saved in this browser for your administrator account.</p></div><button className="text-link" type="button" onClick={() => setPreference({ order: ids, hidden: [] })}>Reset layout</button></div><ol>{ordered.map((widget, index) => <li key={widget.id}><label><input type="checkbox" checked={!preference.hidden.includes(widget.id)} onChange={() => toggle(widget.id)} />{widget.title}</label><div><button className="button secondary" type="button" aria-label={`Move ${widget.title} up`} disabled={index === 0} onClick={() => move(widget.id, -1)}>Move up</button><button className="button secondary" type="button" aria-label={`Move ${widget.title} down`} disabled={index === ordered.length - 1} onClick={() => move(widget.id, 1)}>Move down</button></div></li>)}</ol></section> : null}
    <div className="dashboard-widgets">{ordered.filter((widget) => !preference.hidden.includes(widget.id)).map((widget) => <div className="dashboard-widget" data-dashboard-widget={widget.id} key={widget.id}>{widget.content}</div>)}</div>
  </div>;
}
