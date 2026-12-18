"use client";

import type { AnalyticsKind } from "./types";
type Preference = "allow" | "decline";
type Visit = { id: string; touchedAt: number };

const preferenceKey = "mango-analytics-preference";
const visitKey = "mango-analytics-visit";
const preferenceChanged = "mango-analytics-preference-changed";
const visitLifetime = 30 * 60 * 1000;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function readAnalyticsPreference(): Preference | null {
  try {
    const value = localStorage.getItem(preferenceKey);
    return value === "allow" || value === "decline" ? value : null;
  } catch {
    return "decline";
  }
}

export function saveAnalyticsPreference(value: Preference) {
  try {
    localStorage.setItem(preferenceKey, value);
    if (value === "decline") sessionStorage.removeItem(visitKey);
  } catch { /* Keep analytics optional when browser storage is unavailable. */ }
  window.dispatchEvent(new Event(preferenceChanged));
}

export function subscribeAnalyticsPreference(changed: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key !== preferenceKey && event.key !== null) return;
    if (readAnalyticsPreference() !== "allow") {
      try { sessionStorage.removeItem(visitKey); } catch { /* Browser storage is unavailable. */ }
    }
    changed();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(preferenceChanged, changed);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(preferenceChanged, changed);
  };
}

function activeVisit(now: number): Visit | null {
  const raw = sessionStorage.getItem(visitKey);
  if (!raw) return null;
  try {
    const visit = JSON.parse(raw) as Visit | null;
    return visit && typeof visit.id === "string" && uuid.test(visit.id) && typeof visit.touchedAt === "number"
      && visit.touchedAt <= now && now - visit.touchedAt < visitLifetime ? visit : null;
  } catch { return null; }
}

export function currentAnalyticsVisit() {
  if (readAnalyticsPreference() !== "allow") return undefined;
  try { return activeVisit(Date.now())?.id; } catch { return undefined; }
}

export function trackWebsiteEvent(kind: AnalyticsKind) {
  if (readAnalyticsPreference() !== "allow") return;
  try {
    const touchedAt = Date.now();
    const id = activeVisit(touchedAt)?.id ?? crypto.randomUUID();
    sessionStorage.setItem(visitKey, JSON.stringify({ id, touchedAt }));
    void fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: crypto.randomUUID(), visitId: id, kind }),
      keepalive: true,
    }).catch(() => { /* Analytics must not affect shopping. */ });
  } catch { /* Analytics must not affect shopping. */ }
}
