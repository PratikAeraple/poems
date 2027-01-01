"use client";

import { useState } from "react";
import { updateAppearanceAction } from "@/app/admin/actions";
import type { SiteAppearance } from "@/lib/appearance";

const colorNames = ["paper", "surface", "ink", "muted", "line", "accent", "accentSoft"] as const;
const colorLabels: Record<(typeof colorNames)[number], string> = { paper: "Page background", surface: "Surface", ink: "Primary text", muted: "Secondary text", line: "Borders", accent: "Accent", accentSoft: "Accent background" };

export function AppearanceEditor({ appearance }: { appearance: SiteAppearance }) {
  const [light, setLight] = useState(appearance.light);
  const [dark, setDark] = useState(appearance.dark);
  return <div className="appearance-editor"><form action={updateAppearanceAction} className="form-stack">
    <div className="appearance-palettes">{(["light", "dark"] as const).map((mode) => { const values = mode === "light" ? light : dark; const setValues = mode === "light" ? setLight : setDark; return <fieldset className="field appearance-palette" key={mode}><legend>{mode === "light" ? "Light theme" : "Dark theme"}</legend><div className="appearance-color-grid">{colorNames.map((name) => <label key={name}>{colorLabels[name]}<input aria-label={`${mode} ${colorLabels[name]}`} type="color" name={`${mode}.${name}`} value={values[name]} onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))} /></label>)}</div></fieldset>; })}</div>
    <div className="form-row"><label>Poem reading width<select name="readingWidth" defaultValue={appearance.readingWidth}><option value="640">Narrow · 640px</option><option value="750">Comfortable · 750px</option><option value="880">Wide · 880px</option><option value="1000">Extra wide · 1000px</option></select></label><label>Website maximum width<select name="siteWidth" defaultValue={appearance.siteWidth}><option value="1000">1000px</option><option value="1120">1120px</option><option value="1280">1280px</option><option value="1440">1440px</option></select></label></div>
    <div className="form-row"><label>Poetry typeface<select name="readingFont" defaultValue={appearance.readingFont}><option value="Georgia">Georgia</option><option value="Lora">Lora with serif fallback</option><option value="Cormorant Garamond">Cormorant Garamond with serif fallback</option><option value="EB Garamond">EB Garamond with serif fallback</option><option value="system-serif">System serif</option></select></label><label>Interface typeface<select name="bodyFont" defaultValue={appearance.bodyFont}><option value="system">System interface</option><option value="Arial">Arial</option><option value="Verdana">Verdana</option></select></label></div>
    <label>First visit theme<select name="defaultTheme" defaultValue={appearance.defaultTheme}><option value="system">Follow device preference</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
    <div className="appearance-preview-grid"><section style={{ background: light.paper, color: light.ink, borderColor: light.line, fontFamily: "Georgia, serif" }}><small style={{ color: light.accent }}>LIVE LIGHT PREVIEW</small><h3>Words in a quiet moment</h3><p style={{ color: light.muted }}>The chosen palette appears in this sample before you save.</p><span style={{ background: light.accentSoft, color: light.accent }}>Sample accent</span></section><section style={{ background: dark.paper, color: dark.ink, borderColor: dark.line, fontFamily: "Georgia, serif" }}><small style={{ color: dark.accent }}>LIVE DARK PREVIEW</small><h3>Words in a quiet moment</h3><p style={{ color: dark.muted }}>Check both themes while adjusting colours.</p><span style={{ background: dark.accentSoft, color: dark.accent }}>Sample accent</span></section></div>
    <p className="field-hint">Theme colors are checked as six-digit hex values. The browser’s system font fallback is used when a named font is not installed; no external font service is contacted.</p><button className="button" type="submit">Save appearance</button>
  </form></div>;
}
