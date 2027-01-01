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
  return <form action={updatePoemProtectionOverrideAction} className="form-stack poem-protection-override">
    <input type="hidden" name="id" value={id} />
    <div className="field"><label htmlFor="poem-protection-mode">Poem protection</label><select id="poem-protection-mode" name="mode" defaultValue={current ? "custom" : "inherit"}><option value="inherit">Use site defaults</option><option value="custom">Customize for this poem</option></select><span className="field-hint">Site defaults currently use the {global.preset} preset. A custom choice applies only to this poem.</span></div>
    <fieldset className="collection-picker"><legend>Custom controls</legend><div className="poem-protection-controls">{controls.map(([key, label]) => <label className="check-row" key={key}><input type="checkbox" name={key} value="true" defaultChecked={values[key] === true} />{label}</label>)}</div></fieldset>
    <div className="form-row"><label>Watermark text<input name="watermarkText" maxLength={160} defaultValue={current?.watermarkText ?? global.watermarkText} /><span className="field-hint">Use {"{author}"} to insert the current author name.</span></label><label>Copy warning<input name="warningMessage" maxLength={180} defaultValue={current?.warningMessage ?? global.warningMessage} /></label></div>
    <div className="form-row"><label>Watermark opacity<input name="watermarkOpacity" type="number" min="0.03" max="0.25" step="0.01" defaultValue={current?.watermarkOpacity ?? global.watermarkOpacity} /></label><label>Watermark rotation<input name="watermarkRotation" type="number" min="-60" max="60" step="1" defaultValue={current?.watermarkRotation ?? global.watermarkRotation} /></label></div>
    <div className="poem-watermark-preview" aria-label="Watermark preview" style={{ opacity: current?.watermarkOpacity ?? global.watermarkOpacity, transform: "rotate(" + (current?.watermarkRotation ?? global.watermarkRotation) + "deg)" }}>{(current?.watermarkText ?? global.watermarkText).replaceAll("{author}", "Simran")}</div>
    <p className="field-hint">Browser deterrence cannot prevent operating-system screenshots or guarantee that public text cannot be extracted. Restrictions stay scoped to the poem and do not block browser zoom or administrator editing.</p>
    <button className="button secondary" type="submit">Save poem protection</button>
  </form>;
}
