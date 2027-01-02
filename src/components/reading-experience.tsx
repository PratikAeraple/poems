"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

export function ReadingExperience({ children }: { children: ReactNode }) {
  const [fontSize, setFontSize] = useState(22);
  const [lineHeight, setLineHeight] = useState(1.85);
  const [progress, setProgress] = useState(0);
  const [theme, setTheme] = useState<"site" | "paper" | "night">("site");
  const [focus, setFocus] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(scrollable > 0 ? Math.max(0, Math.min(100, Math.round((window.scrollY / scrollable) * 100))) : 100);
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    const restore = window.setTimeout(() => {
      try {
        const savedTheme = localStorage.getItem("poems-reading-theme");
        const savedSize = Number(localStorage.getItem("poems-reading-size"));
        const savedSpacing = Number(localStorage.getItem("poems-reading-spacing"));
        if (savedTheme === "paper" || savedTheme === "night" || savedTheme === "site") setTheme(savedTheme);
        if (Number.isFinite(savedSize) && savedSize >= 16 && savedSize <= 34) setFontSize(savedSize);
        if ([1.6, 1.85, 2.1].includes(savedSpacing)) setLineHeight(savedSpacing);
      } catch { /* Storage may be unavailable; in-memory controls remain available. */ }
    }, 0);
    const updateFullscreen = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => { window.clearTimeout(restore); document.removeEventListener("fullscreenchange", updateFullscreen); };
  }, []);

  const updateTheme = (value: "site" | "paper" | "night") => {
    setTheme(value);
    try { localStorage.setItem("poems-reading-theme", value); } catch { /* Optional local preference. */ }
  };
  const updateSize = (next: number) => {
    const value = Math.max(16, Math.min(34, next));
    setFontSize(value);
    try { localStorage.setItem("poems-reading-size", String(value)); } catch { /* Optional local preference. */ }
  };
  const updateSpacing = (value: number) => {
    setLineHeight(value);
    try { localStorage.setItem("poems-reading-spacing", String(value)); } catch { /* Optional local preference. */ }
  };
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.querySelector<HTMLElement>(".reading-experience")?.requestFullscreen();
    } catch { setFocus((current) => !current); }
  };

  const style = { "--reading-font-size": `${fontSize}px`, "--reading-line-height": lineHeight } as CSSProperties;
  return <section className={`reading-experience${focus ? " is-focused" : ""}`} data-reading-theme={theme} style={style} aria-label="Reading controls">
    <div className="reading-tools" aria-label="Reading preferences">
      <span>Reading</span>
      <div className="reading-tool-group" aria-label="Text size">
        <button type="button" aria-label="A− decrease text size" onClick={() => updateSize(fontSize - 2)} disabled={fontSize <= 16}>A−</button>
        <output aria-live="polite">{fontSize}px</output>
        <button type="button" aria-label="A+ increase text size" onClick={() => updateSize(fontSize + 2)} disabled={fontSize >= 34}>A+</button>
      </div>
      <label>Line spacing<select aria-label="Line spacing" value={lineHeight} onChange={(event) => updateSpacing(Number(event.target.value))}><option value="1.6">Compact</option><option value="1.85">Comfortable</option><option value="2.1">Relaxed</option></select></label>
      <label>Reading theme<select aria-label="Reading theme" value={theme} onChange={(event) => updateTheme(event.target.value as typeof theme)}><option value="site">Follow website</option><option value="paper">Warm paper</option><option value="night">Night reading</option></select></label>
      <button className="reading-mode-button" type="button" onClick={() => setFocus((current) => !current)} aria-pressed={focus}>{focus ? "Exit focus" : "Focus reading"}</button>
      <button className="reading-mode-button" type="button" onClick={toggleFullscreen} aria-pressed={fullscreen}>{fullscreen ? "Exit fullscreen" : "Fullscreen"}</button>
    </div>
    <div className="reading-progress" role="progressbar" aria-label="Page reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
    {children}
  </section>;
}
