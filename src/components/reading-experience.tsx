"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

export function ReadingExperience({ children }: { children: ReactNode }) {
  const [fontSize, setFontSize] = useState(22);
  const [lineHeight, setLineHeight] = useState(1.85);
  const [progress, setProgress] = useState(0);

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

  const style = { "--reading-font-size": `${fontSize}px`, "--reading-line-height": lineHeight } as CSSProperties;
  return <section className="reading-experience" style={style} aria-label="Reading controls">
    <div className="reading-tools" aria-label="Reading preferences">
      <span>Reading</span>
      <div className="reading-tool-group" aria-label="Text size">
        <button type="button" aria-label="Decrease text size" onClick={() => setFontSize((size) => Math.max(16, size - 2))} disabled={fontSize <= 16}>A−</button>
        <output aria-live="polite">{fontSize}px</output>
        <button type="button" aria-label="Increase text size" onClick={() => setFontSize((size) => Math.min(34, size + 2))} disabled={fontSize >= 34}>A+</button>
      </div>
      <label>Line spacing<select aria-label="Line spacing" value={lineHeight} onChange={(event) => setLineHeight(Number(event.target.value))}><option value="1.6">Compact</option><option value="1.85">Comfortable</option><option value="2.1">Relaxed</option></select></label>
    </div>
    <div className="reading-progress" role="progressbar" aria-label="Page reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
    {children}
  </section>;
}
