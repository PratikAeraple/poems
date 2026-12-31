"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type EventPayload = {
  kind: "pageview" | "heartbeat" | "milestone";
  pageId: string;
  path: string;
  title?: string;
  activeSeconds?: number;
  scrollPercent?: number;
  milestone?: 25 | 50 | 75 | 100;
  screenWidth?: number;
  screenHeight?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  colourScheme?: "light" | "dark";
  language?: string;
  timezone?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
};

export function AnalyticsTracker() {
  const pathname = usePathname();
  const pageViewId = useRef("");
  const seconds = useRef(0);
  const lastHeartbeat = useRef(0);
  const maxScroll = useRef(0);
  const sentMilestones = useRef(new Set<number>());
  const lastActivity = useRef(0);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin") || pathname.startsWith("/api/")) return;
    let alive = true;
    pageViewId.current = crypto.randomUUID();
    seconds.current = 0;
    lastHeartbeat.current = 0;
    maxScroll.current = 0;
    sentMilestones.current = new Set();
    lastActivity.current = Date.now();

    const path = pathname.slice(0, 512);
    const query = new URLSearchParams(window.location.search);
    const pagePayload: EventPayload = {
      kind: "pageview", pageId: pageViewId.current, path, title: document.title.slice(0, 160),
      screenWidth: window.screen.width, screenHeight: window.screen.height,
      viewportWidth: window.innerWidth, viewportHeight: window.innerHeight,
      colourScheme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
      language: navigator.language.slice(0, 35),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone.slice(0, 80),
      referrer: (() => { try { return document.referrer ? new URL(document.referrer).origin : undefined; } catch { return undefined; } })(),
      utmSource: query.get("utm_source")?.slice(0, 120) ?? undefined,
      utmMedium: query.get("utm_medium")?.slice(0, 120) ?? undefined,
      utmCampaign: query.get("utm_campaign")?.slice(0, 120) ?? undefined,
    };

    const send = async (payload: EventPayload) => {
      try {
        await fetch("/api/analytics/events", { method: "POST", credentials: "same-origin", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      } catch { /* Analytics must never interrupt reading. */ }
    };

    const measureScroll = () => {
      lastActivity.current = Date.now();
      const range = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const percent = Math.max(0, Math.min(100, Math.round((window.scrollY / range) * 100)));
      maxScroll.current = Math.max(maxScroll.current, percent);
      const reached = ([25, 50, 75, 100] as const).find((point) => maxScroll.current >= point && !sentMilestones.current.has(point));
      if (reached) {
        sentMilestones.current.add(reached);
        void send({ kind: "milestone", pageId: pageViewId.current, path, scrollPercent: reached, milestone: reached });
      }
    };
    const markActivity = () => { lastActivity.current = Date.now(); };
    const onVisibility = () => {
      if (document.visibilityState === "visible") lastActivity.current = Date.now();
      else if (seconds.current > lastHeartbeat.current) { void send({ kind: "heartbeat", pageId: pageViewId.current, path, activeSeconds: Math.min(15, seconds.current - lastHeartbeat.current), scrollPercent: maxScroll.current }); lastHeartbeat.current = seconds.current; }
    };
    const onPageHide = () => { if (seconds.current > lastHeartbeat.current) void send({ kind: "heartbeat", pageId: pageViewId.current, path, activeSeconds: Math.min(15, seconds.current - lastHeartbeat.current), scrollPercent: maxScroll.current }); };
    const timer = window.setInterval(() => {
      if (!alive) return;
      const isActive = document.visibilityState === "visible" && Date.now() - lastActivity.current < 30_000;
      if (isActive) seconds.current += 1;
      if (seconds.current - lastHeartbeat.current >= 15 || Date.now() - lastActivity.current < 500) {
        const delta = Math.min(15, seconds.current - lastHeartbeat.current);
        if (delta > 0) {
          lastHeartbeat.current = seconds.current;
          void send({ kind: "heartbeat", pageId: pageViewId.current, path, activeSeconds: delta, scrollPercent: maxScroll.current });
        }
      }
    }, 1000);

    void send(pagePayload);
    window.addEventListener("scroll", measureScroll, { passive: true });
    window.addEventListener("pointerdown", markActivity, { passive: true });
    window.addEventListener("keydown", markActivity, { passive: true });
    window.addEventListener("touchstart", markActivity, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("scroll", measureScroll);
      window.removeEventListener("pointerdown", markActivity);
      window.removeEventListener("keydown", markActivity);
      window.removeEventListener("touchstart", markActivity);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [pathname]);

  return null;
}
