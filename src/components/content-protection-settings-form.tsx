"use client";

import { useState } from "react";
import { contentProtectionPreset, type ContentProtectionSettings } from "@/lib/content-protection";
import { updateContentProtectionAction } from "@/app/admin/actions";

const switches: Array<[keyof ContentProtectionSettings, string]> = [
  ["enabled", "Enable public poem deterrence"],
  ["disableSelection", "Restrict text selection"],
  ["blockContextMenu", "Block context-menu actions on poems"],
  ["blockCopy", "Block copy and cut actions on poems"],
  ["blockDrag", "Block dragging text and images"],
  ["restrictPrinting", "Replace poem text in ordinary print layouts"],
  ["restrictBrowserSave", "Restrict save and print shortcuts over poems"],
  ["watermarkEnabled", "Show copyright watermark"],
  ["repeatedWatermark", "Repeat the watermark across the reading area"],
  ["concealWhenHidden", "Conceal the poem while its browser tab is hidden"],
  ["sessionWatermarkEnabled", "Show a consented pseudonymous session reference"],
  ["logProtectionEvents", "Record consented protection interactions"],
];

export function ContentProtectionSettingsForm({ initial }: { initial: ContentProtectionSettings }) {
  const [settings, setSettings] = useState(initial);
  const previewText = `${settings.watermarkText.replaceAll("{author}", "Simran")}${settings.sessionWatermarkEnabled ? " · R7K92M" : ""}`;
  function toggle(key: keyof ContentProtectionSettings, checked: boolean) {
    setSettings((current) => ({ ...current, preset: "custom", [key]: checked }));
  }
  return <form action={updateContentProtectionAction} className="form-stack">
    <div className="field"><label htmlFor="protectionPreset">Protection preset</label><select id="protectionPreset" value={settings.preset} onChange={(event) => setSettings((current) => contentProtectionPreset(current, event.target.value as ContentProtectionSettings["preset"]))}><option value="standard">Standard</option><option value="strict">Strict</option><option value="maximum">Maximum practical</option><option value="custom">Custom</option></select><span className="field-hint">Presets affect browser deterrence only. They cannot prevent operating-system screenshots or guarantee that public text cannot be extracted.</span><input type="hidden" name="preset" value={settings.preset} /></div>
    <fieldset className="protection-switch-list"><legend>Public poem controls</legend>{switches.map(([key, label]) => <label className="protection-switch" key={key}><input type="checkbox" checked={Boolean(settings[key])} onChange={(event) => toggle(key, event.target.checked)} /><span>{label}{key === "logProtectionEvents" ? <small>Only after analytics consent; no selected or copied text is sent.</small> : null}{key === "sessionWatermarkEnabled" ? <small>Optional and off by default. Only shown after analytics consent, using a random session reference; never a name, email, or IP address.</small> : null}</span><input type="hidden" name={key} value={String(Boolean(settings[key]))} /></label>)}</fieldset>
    <div className="field"><label htmlFor="watermarkText">Watermark text</label><input id="watermarkText" name="watermarkText" value={settings.watermarkText} onChange={(event) => setSettings((current) => ({ ...current, preset: "custom", watermarkText: event.target.value }))} maxLength={160} required /><span className="field-hint">Use <code>{"{author}"}</code> to insert the configured author name. Never put visitor details here.</span></div>
    <div className="form-row"><div className="field"><label htmlFor="watermarkOpacity">Watermark opacity</label><input id="watermarkOpacity" name="watermarkOpacity" type="number" min="0.03" max="0.25" step="0.01" value={settings.watermarkOpacity} onChange={(event) => setSettings((current) => ({ ...current, preset: "custom", watermarkOpacity: Number(event.target.value) }))} /></div><div className="field"><label htmlFor="watermarkRotation">Watermark angle</label><input id="watermarkRotation" name="watermarkRotation" type="number" min="-60" max="60" value={settings.watermarkRotation} onChange={(event) => setSettings((current) => ({ ...current, preset: "custom", watermarkRotation: Number(event.target.value) }))} /></div></div>
    <div className="form-row"><div className="field"><label htmlFor="watermarkColor">Watermark colour</label><input id="watermarkColor" name="watermarkColor" type="color" value={settings.watermarkColor} onChange={(event) => setSettings((current) => ({ ...current, preset: "custom", watermarkColor: event.target.value }))} /></div><div className="field"><label htmlFor="watermarkFontSize">Watermark font size</label><input id="watermarkFontSize" name="watermarkFontSize" type="number" min="8" max="36" step="1" value={settings.watermarkFontSize} onChange={(event) => setSettings((current) => ({ ...current, preset: "custom", watermarkFontSize: Number(event.target.value) }))} /></div></div>
    <div className="form-row"><div className="field"><label htmlFor="watermarkHorizontalSpacing">Horizontal repeat spacing</label><input id="watermarkHorizontalSpacing" name="watermarkHorizontalSpacing" type="number" min="20" max="180" step="1" value={settings.watermarkHorizontalSpacing} onChange={(event) => setSettings((current) => ({ ...current, preset: "custom", watermarkHorizontalSpacing: Number(event.target.value) }))} /></div><div className="field"><label htmlFor="watermarkVerticalSpacing">Vertical repeat spacing</label><input id="watermarkVerticalSpacing" name="watermarkVerticalSpacing" type="number" min="20" max="180" step="1" value={settings.watermarkVerticalSpacing} onChange={(event) => setSettings((current) => ({ ...current, preset: "custom", watermarkVerticalSpacing: Number(event.target.value) }))} /></div></div>
    <div className={`watermark-settings-preview${settings.repeatedWatermark ? " is-repeated" : ""}`} role="img" aria-label={settings.watermarkEnabled ? `Watermark preview: ${previewText}` : "Watermark preview: disabled"} style={{ columnGap: `${settings.watermarkHorizontalSpacing}px`, rowGap: `${settings.watermarkVerticalSpacing}px` }}>{settings.watermarkEnabled ? settings.repeatedWatermark ? Array.from({ length: 6 }, (_, index) => <span key={index} style={{ opacity: settings.watermarkOpacity, color: settings.watermarkColor, fontSize: `${settings.watermarkFontSize}px`, transform: `rotate(${settings.watermarkRotation}deg)` }}>{previewText}</span>) : <span style={{ opacity: settings.watermarkOpacity, color: settings.watermarkColor, fontSize: `${settings.watermarkFontSize}px`, transform: `rotate(${settings.watermarkRotation}deg)` }}>{previewText}</span> : <span className="watermark-preview-disabled">Watermark disabled</span>}</div>
    <p className="field-hint">Live preview uses the configured author name, text, colour, size, opacity, angle, and repeat spacing. <code>R7K92M</code> is a fixed sample shown only when the optional consented-reference setting is on; it is not a reader identifier.</p>
    <div className="field"><label htmlFor="warningMessage">Copy warning</label><input id="warningMessage" name="warningMessage" value={settings.warningMessage} onChange={(event) => setSettings((current) => ({ ...current, preset: "custom", warningMessage: event.target.value }))} maxLength={180} required /></div>
    <button className="button" type="submit">Save protection settings</button>
  </form>;
}
