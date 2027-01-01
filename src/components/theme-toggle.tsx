"use client";

import { Moon } from "lucide-react";
import { useEffect } from "react";

export function ThemeToggle() {
  useEffect(() => {
    const stored = localStorage.getItem("poems-theme");
    const configured = document.documentElement.dataset.defaultTheme;
    const isDark = stored ? stored === "dark" : configured === "dark" ? true : configured === "light" ? false : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
  }, []);
  function toggle() {
    const next = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.theme = next ? "dark" : "light";
    localStorage.setItem("poems-theme", next ? "dark" : "light");
  }
  return <button className="icon-button" onClick={toggle} aria-label="Toggle light and dark theme" title="Toggle light and dark theme"><Moon aria-hidden /></button>;
}
