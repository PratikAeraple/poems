"use client";

import { useState } from "react";
import { updatePoemProtectionOverrideAction } from "@/app/admin/actions";
import type { ContentProtectionSettings, PoemProtectionOverride } from "@/lib/content-protection";

const controls: Array<[keyof PoemProtectionOverride, string]> = [
  ["enabled", "Enable protection"],
  ["disableSelection", "Restrict text selection"],
  ["blockContextMenu", "Restrict context menu"],
  ["blockCopy", "Restrict copy and cut"],
  ["blockDrag", "Restrict dragging"],
  ["restrictPrinting", "Replace printed content with the copyright notice"],
  ["restrictBrowserSave", "Restrict browser save and print shortcuts"],
  ["watermarkEnabled", "Show the site watermark"],
  ["repeatedWatermark", "Repeat the watermark across the poem"],
  ["concealWhenHidden", "Conceal poem when its tab is hidden"],
  ["sessionWatermarkEnabled", "Show consented pseudonymous session reference"],
];

export function PoemProtectionOverrideForm({ id, current, global }: { id: string; current: PoemProtectionOverride | null; global: ContentProtectionSettings }) {
  const values = current ?? global;
  const [preview, setPreview] = useState<ContentProtectionSettings>(() => ({ ...global, ...values, preset: "custom" }));
  const watermark = `${preview.watermarkText.replaceAll("{author}", "Simran")}${preview.sessionWatermarkEnabled ? " · R7K92M" : ""}`;
  return <form action={updatePoemProtectionOverrideAction} className="form-stack poem-protection-override">
    <input type="hidden" name="id" value={id} />
    <div className="field"><label htmlFor="poem-protection-mode">Poem protection</label><select id="poem-protection-mode" name="mode" defaultValue={current ? "custom" : "inherit"}><option value="inherit">Use site defaults</option><option value="custom">Customize for this poem</option></select><span className="field-hint">Site defaults currently use the {global.preset} preset. A custom choice applies only to this poem.</span></div>
    <fieldset className="collection-picker"><legend>Custom controls</legend><div className="poem-protection-controls">{controls.map(([key, label]) => <label className="check-row" key={key}><input type="checkbox" name={key} value="true" checked={Boolean(preview[key])} onChange={(event) => setPreview((state) => ({ ...state, [key]: event.target.checked }))} />{label}</label>)}</div></fieldset>
    <div className="form-row"><label>Watermark text<input name="watermarkText" maxLength={160} value={preview.watermarkText} onChange={(event) => setPreview((state) => ({ ...state, watermarkText: event.target.value }))} /><span className="field-hint">Use {"{author}"} to insert the current author name.</span></label><label>Copy warning<input name="warningMessage" maxLength={180} value={preview.warningMessage} onChange={(event) => setPreview((state) => ({ ...state, warningMessage: event.target.value }))} /></label></div>
    <div className="form-row"><label>Watermark opacity<input name="watermarkOpacity" type="number" min="0.03" max="0.25" step="0.01" value={preview.watermarkOpacity} onChange={(event) => setPreview((state) => ({ ...state, watermarkOpacity: Number(event.target.value) }))} /></label><label>Watermark rotation<input name="watermarkRotation" type="number" min="-60" max="60" step="1" value={preview.watermarkRotation} onChange={(event) => setPreview((state) => ({ ...state, watermarkRotation: Number(event.target.value) }))} /></label></div>
    <div className="form-row"><label>Watermark colour<input name="watermarkColor" type="color" value={preview.watermarkColor} onChange={(event) => setPreview((state) => ({ ...state, watermarkColor: event.target.value }))} /></label><label>Watermark font size<input name="watermarkFontSize" type="number" min="8" max="36" step="1" value={preview.watermarkFontSize} onChange={(event) => setPreview((state) => ({ ...state, watermarkFontSize: Number(event.target.value) }))} /></label></div>
    <div className="form-row"><label>Horizontal repeat spacing<input name="watermarkHorizontalSpacing" type="number" min="20" max="180" step="1" value={preview.watermarkHorizontalSpacing} onChange={(event) => setPreview((state) => ({ ...state, watermarkHorizontalSpacing: Number(event.target.value) }))} /></label><label>Vertical repeat spacing<input name="watermarkVerticalSpacing" type="number" min="20" max="180" step="1" value={preview.watermarkVerticalSpacing} onChange={(event) => setPreview((state) => ({ ...state, watermarkVerticalSpacing: Number(event.target.value) }))} /></label></div>
    <div className={`poem-watermark-preview${preview.repeatedWatermark ? " is-repeated" : ""}`} role="img" aria-label={preview.watermarkEnabled ? `Watermark preview: ${watermark}${preview.repeatedWatermark ? ", repeated" : ""}` : "Watermark preview: disabled"} style={{ columnGap: `${preview.watermarkHorizontalSpacing}px`, rowGap: `${preview.watermarkVerticalSpacing}px` }}>
      {preview.watermarkEnabled ? preview.repeatedWatermark ? Array.from({ length: 9 }, (_, index) => <span key={index} style={{ opacity: preview.watermarkOpacity, color: preview.watermarkColor, fontSize: `${preview.watermarkFontSize}px`, transform: `rotate(${preview.watermarkRotation}deg)` }}>{watermark}</span>) : <span style={{ opacity: preview.watermarkOpacity, color: preview.watermarkColor, fontSize: `${preview.watermarkFontSize}px`, transform: `rotate(${preview.watermarkRotation}deg)` }}>{watermark}</span> : <span className="watermark-preview-disabled">Watermark disabled</span>}
    </div>
    <p className="field-hint">Preview updates as you edit the text, angle, opacity, repeat, and enabled controls. <code>R7K92M</code> is a fixed sample only, not a reader identifier. Browser deterrence cannot prevent operating-system screenshots or guarantee that public text cannot be extracted. Restrictions stay scoped to the poem and do not block browser zoom or administrator editing.</p>
    <button className="button secondary" type="submit">Save poem protection</button>
  </form>;
}
