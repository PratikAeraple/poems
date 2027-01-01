"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CARD_FONTS as fontChoices, CARD_TEMPLATES as templates, parseCustomCardTemplates, type CardTemplate } from "@/lib/poetry-card";

type PoemChoice = { id: string; title: string; content: string };
const sizes: Record<string, [number, number]> = { square: [1080, 1080], portrait: [1080, 1350], story: [1080, 1920], custom: [1080, 1080] };

function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (!text) return [""];
  const words = text.split(/\s+/u);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) { lines.push(line); line = word; }
    else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

export function PoetryCardStudio({ poems, authorName, domain }: { poems: PoemChoice[]; authorName: string; domain: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backgroundRef = useRef<HTMLImageElement | null>(null);
  const [poemId, setPoemId] = useState(poems[0]?.id ?? "");
  const [templateId, setTemplateId] = useState("ivory");
  const [customTemplates, setCustomTemplates] = useState<CardTemplate[]>([]);
  const [paperColor, setPaperColor] = useState(templates[0].paper);
  const [inkColor, setInkColor] = useState(templates[0].ink);
  const [accentColor, setAccentColor] = useState(templates[0].accent);
  const [font, setFont] = useState(templates[0].font);
  const [customName, setCustomName] = useState("");
  const [backgroundVersion, setBackgroundVersion] = useState(0);
  const [format, setFormat] = useState("square");
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1080);
  const [text, setText] = useState(poems[0]?.content ?? "");
  const [fontSize, setFontSize] = useState(44);
  const [alignment, setAlignment] = useState<CanvasTextAlign>("center");
  const [watermark, setWatermark] = useState(true);
  const [status, setStatus] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [textOverflows, setTextOverflows] = useState(false);
  useEffect(() => {
    let active = true;
    void fetch("/api/admin/publishing/card-templates", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => { if (!response.ok) throw new Error("load failed"); const value = await response.json() as { templates?: unknown }; if (active) setCustomTemplates(parseCustomCardTemplates(value.templates)); })
      .catch(() => { if (active) setStatus("Saved shared templates could not be loaded. Try refreshing this page."); });
    return () => { active = false; };
  }, []);
  const baseTemplate = useMemo(() => [...templates, ...customTemplates].find((item) => item.id === templateId) ?? templates[0], [customTemplates, templateId]);
  const template = useMemo(() => ({ ...baseTemplate, paper: paperColor, ink: inkColor, accent: accentColor, font }), [accentColor, baseTemplate, font, inkColor, paperColor]);
  const poem = poems.find((item) => item.id === poemId);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    canvas.width = format === "custom" ? Math.max(320, Math.min(2160, width)) : sizes[format][0];
    canvas.height = format === "custom" ? Math.max(320, Math.min(3840, height)) : sizes[format][1];
    const w = canvas.width; const h = canvas.height;
    context.fillStyle = template.paper; context.fillRect(0, 0, w, h);
    if (backgroundRef.current) {
      const image = backgroundRef.current; const scale = Math.max(w / image.width, h / image.height);
      context.save(); context.globalAlpha = .28; context.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale); context.restore();
    }
    context.strokeStyle = template.accent; context.fillStyle = template.accent;
    if (template.mark === "letter" || template.mark === "paper") { context.lineWidth = Math.max(2, w / 540); context.strokeRect(w * .065, h * .065, w * .87, h * .87); }
    if (template.mark === "floral") { context.globalAlpha = .5; for (const [x, y] of [[.09, .12], [.91, .12], [.09, .88], [.91, .88]]) { context.beginPath(); context.arc(w * x, h * y, w * .018, 0, Math.PI * 2); context.fill(); } context.globalAlpha = 1; }
    context.fillStyle = template.ink; context.textAlign = alignment; context.textBaseline = "middle";
    const maxWidth = w * .74;
    context.font = `${template.font.includes("cursive") ? "italic " : ""}${fontSize}px ${template.font}`;
    const lines = text.split("\n").flatMap((line) => line ? wrapText(context, line, maxWidth) : [""]);
    const lineCount = Math.max(lines.length, 1); const fittedSize = Math.max(20, Math.min(fontSize, (h * .62) / (lineCount * 1.48)));
    const fittedLine = fittedSize * 1.48;
    context.font = `${fittedSize}px ${template.font}`;
    const maxTextHeight = h * .68; const drawCount = Math.min(lines.length, Math.floor(maxTextHeight / fittedLine));
    setTextOverflows(lines.length > drawCount);
    const anchorX = alignment === "left" ? w * .15 : alignment === "right" ? w * .85 : w / 2;
    context.textAlign = alignment;
    let y = h / 2 - (drawCount * fittedLine) / 2;
    for (const line of lines.slice(0, drawCount)) { context.fillText(line, anchorX, y, maxWidth); y += fittedLine; }
    if (lines.length > drawCount) { context.fillStyle = template.accent; context.font = `${Math.max(18, fittedSize * .48)}px Arial`; context.textAlign = "center"; context.fillText("Excerpt", w / 2, h * .84); }
    context.fillStyle = template.accent; context.textAlign = "center"; context.font = `600 ${Math.max(19, w * .021)}px Arial`; context.fillText(poem?.title ?? "A poem", w / 2, h * .13, w * .76);
    context.font = `${Math.max(16, w * .018)}px Arial`; context.fillText(authorName, w / 2, h * .88);
    if (watermark) { context.globalAlpha = .62; context.font = `${Math.max(14, w * .014)}px Arial`; context.fillText(`© ${authorName} · ${domain}`, w / 2, h * .93); context.globalAlpha = 1; }
  }, [alignment, authorName, backgroundVersion, domain, fontSize, format, height, poem?.title, template, text, watermark, width]);

  function choosePoem(id: string) { setPoemId(id); setText(poems.find((item) => item.id === id)?.content ?? ""); }
  function chooseTemplate(id: string) { const selected = [...templates, ...customTemplates].find((item) => item.id === id) ?? templates[0]; setTemplateId(id); setPaperColor(selected.paper); setInkColor(selected.ink); setAccentColor(selected.accent); setFont(selected.font); }
  async function saveCustomTemplate() {
    const name = customName.trim();
    if (name.length < 2 || name.length > 40) { setStatus("Name the template with 2 to 40 characters."); return; }
    try {
      const id = `custom-${crypto.randomUUID().slice(0, 20)}`;
      setSavingTemplate(true);
      const response = await fetch("/api/admin/publishing/card-templates", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save", template: { id, name, paper: paperColor, ink: inkColor, accent: accentColor, font, mark: baseTemplate.mark } }) });
      const result = await response.json() as { templates?: unknown };
      if (!response.ok) throw new Error(response.status === 409 ? "The shared template limit was reached or the identifier was already used." : "The shared template could not be saved.");
      const next = parseCustomCardTemplates(result.templates);
      setCustomTemplates(next); setTemplateId(id); setCustomName(""); setStatus("Custom template saved to the shared library.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "The shared template could not be saved."); }
    finally { setSavingTemplate(false); }
  }
  async function removeCustomTemplate() {
    const current = customTemplates.find((item) => item.id === templateId);
    if (!current || !window.confirm(`Delete saved card template “${current.name}” from the shared library?`)) return;
    setSavingTemplate(true);
    try {
      const response = await fetch("/api/admin/publishing/card-templates", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", id: current.id }) });
      const result = await response.json() as { templates?: unknown };
      if (!response.ok) throw new Error("The shared template could not be deleted.");
      setCustomTemplates(parseCustomCardTemplates(result.templates));
      chooseTemplate("ivory");
      setStatus("Saved template removed from the shared library.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "The shared template could not be deleted."); }
    finally { setSavingTemplate(false); }
  }
  function chooseFormat(value: string) { setFormat(value); if (value !== "custom") { setWidth(sizes[value][0]); setHeight(sizes[value][1]); } }
  async function uploadBackground(file?: File) {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) { setStatus("Choose an image file under 12 MB."); return; }
    try {
      const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      const png = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => head[index] === byte);
      const jpeg = head[0] === 255 && head[1] === 216 && head[2] === 255;
      const webp = String.fromCharCode(...head.slice(0, 4)) === "RIFF" && String.fromCharCode(...head.slice(8, 12)) === "WEBP";
      if (!png && !jpeg && !webp) { setStatus("Choose a valid PNG, JPEG, or WebP image under 12 MB."); return; }
      const image = new Image(); const objectUrl = URL.createObjectURL(file); image.onload = () => { backgroundRef.current = image; URL.revokeObjectURL(objectUrl); setBackgroundVersion((version) => version + 1); setStatus("Background photograph added to the preview."); }; image.onerror = () => { URL.revokeObjectURL(objectUrl); setStatus("That image could not be read."); }; image.src = objectUrl;
    } catch { setStatus("That image could not be read."); }
  }
  function exportCard(type: "png" | "jpeg") {
    const canvas = canvasRef.current;
    if (!canvas || !text.trim()) { setStatus("Choose or enter some writing before exporting."); return; }
    if (textOverflows) { setStatus("Shorten the text or reduce its size so the entire selection fits before exporting."); return; }
    try {
      canvas.toBlob((blob) => {
        if (!blob) { setStatus("The image could not be exported in this browser."); return; }
        const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `${(poem?.title ?? "poetry-card").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "poetry-card"}.${type === "jpeg" ? "jpg" : "png"}`; link.click(); window.setTimeout(() => URL.revokeObjectURL(link.href), 1000); setStatus(`${type.toUpperCase()} card downloaded at ${canvas.width} × ${canvas.height}px.`);
      }, type === "jpeg" ? "image/jpeg" : "image/png", type === "jpeg" ? .94 : undefined);
    } catch { setStatus("The image could not be exported in this browser."); }
  }

  return <div className="card-studio"><section className="panel card-studio-controls"><div className="form-row"><label>Poem<select aria-label="Poem to include in card" value={poemId} onChange={(event) => choosePoem(event.target.value)}><option value="">Custom excerpt</option>{poems.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label><label>Template<select aria-label="Card template" value={templateId} onChange={(event) => chooseTemplate(event.target.value)}>{templates.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}{customTemplates.length ? <optgroup label="Shared custom templates">{customTemplates.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</optgroup> : null}</select></label></div>
    <label>Poem text or excerpt<textarea rows={7} value={text} maxLength={12000} onChange={(event) => setText(event.target.value)} /></label>{textOverflows ? <p className="form-error" role="alert">The full selection does not fit this card. Shorten it or reduce the text size; export is disabled so lines are not silently omitted.</p> : null}
    <div className="form-row"><label>Format<select value={format} onChange={(event) => chooseFormat(event.target.value)}><option value="square">Instagram square · 1080 × 1080</option><option value="portrait">Instagram portrait · 1080 × 1350</option><option value="story">Story / WhatsApp status · 1080 × 1920</option><option value="custom">Custom dimensions</option></select></label><label>Text size<input type="range" min="24" max="76" step="2" value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} /><span>{fontSize}px</span></label></div>
    {format === "custom" ? <div className="form-row"><label>Width<input type="number" min="320" max="2160" value={width} onChange={(event) => setWidth(Number(event.target.value))} /></label><label>Height<input type="number" min="320" max="3840" value={height} onChange={(event) => setHeight(Number(event.target.value))} /></label></div> : null}
    <div className="form-row"><label>Text alignment<select value={alignment} onChange={(event) => setAlignment(event.target.value as CanvasTextAlign)}><option value="center">Centre</option><option value="left">Left</option><option value="right">Right</option></select></label><label>Typeface<select value={font} onChange={(event) => setFont(event.target.value)}>{fontChoices.map((item) => <option value={item} key={item}>{item.replaceAll("'", "")}</option>)}</select></label></div>
    <div className="form-row"><label>Paper colour<input aria-label="Paper colour" type="color" value={paperColor} onChange={(event) => setPaperColor(event.target.value)} /></label><label>Text colour<input aria-label="Text colour" type="color" value={inkColor} onChange={(event) => setInkColor(event.target.value)} /></label><label>Accent colour<input aria-label="Accent colour" type="color" value={accentColor} onChange={(event) => setAccentColor(event.target.value)} /></label></div>
    <div className="form-row"><label>Background image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => uploadBackground(event.target.files?.[0])} /></label><label>Save this design<input value={customName} maxLength={40} placeholder="Name your template" onChange={(event) => setCustomName(event.target.value)} /></label></div><div className="button-row"><button className="button secondary" type="button" disabled={savingTemplate || customTemplates.length >= 30} onClick={() => void saveCustomTemplate()}>{savingTemplate ? "Saving…" : "Save custom template"}</button>{templateId.startsWith("custom-") ? <button className="button danger-outline" type="button" disabled={savingTemplate} onClick={() => void removeCustomTemplate()}>Delete saved custom template</button> : null}</div>
    <label className="check-row"><input type="checkbox" checked={watermark} onChange={(event) => setWatermark(event.target.checked)} /> Include copyright and website attribution</label>
    <div className="button-row"><button className="button" type="button" disabled={textOverflows} onClick={() => exportCard("png")}>Download PNG</button><button className="button secondary" type="button" disabled={textOverflows} onClick={() => exportCard("jpeg")}>Download JPEG</button></div>{status ? <p role="status" className="comment-success">{status}</p> : null}</section>
    <section className="panel card-studio-preview"><h3>Preview · {template.name}</h3><canvas ref={canvasRef} aria-label={`${poem?.title ?? "Custom"} poetry card preview`} /><p>Rendered locally in this browser. Uploaded background images are not sent to the server.</p></section></div>;
}
