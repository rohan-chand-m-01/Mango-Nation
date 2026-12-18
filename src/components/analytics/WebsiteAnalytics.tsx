"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { readAnalyticsPreference, saveAnalyticsPreference, subscribeAnalyticsPreference, trackWebsiteEvent } from "@/lib/analytics/browser";
import { useBag } from "@/lib/commerce/bag";

const storefrontPages = new Set(["/", "/shop", "/cart", "/checkout", "/story", "/journal", "/bulk", "/sell", "/contact"]);
const isProduct = (path: string) => /^\/shop\/[a-z0-9-]+$/.test(path);
const initialPreference = () => "loading" as const;

export function WebsiteAnalytics() {
  const path = usePathname();
  const eligible = storefrontPages.has(path) || isProduct(path) || /^\/policies\/[a-z-]+$/.test(path);
  const hasItems = useBag(bag => bag.items.length > 0);
  const preference = useSyncExternalStore(subscribeAnalyticsPreference, readAnalyticsPreference, initialPreference);
  const [showPreferences, setShowPreferences] = useState<boolean | null>(null);
  const previousPath = useRef<string | null>(null);
  const allowed = preference === "allow";

  useEffect(() => {
    if (!allowed || !eligible) {
      previousPath.current = null;
      return;
    }
    if (previousPath.current !== path) {
      previousPath.current = path;
      trackWebsiteEvent(isProduct(path) ? "product_view" : "page_view");
    }
  }, [allowed, eligible, path]);

  useEffect(() => {
    if (allowed && hasItems && path === "/checkout") trackWebsiteEvent("checkout_start");
  }, [allowed, hasItems, path]);

  const open = showPreferences ?? (preference === null && eligible && path !== "/checkout");
  function choose(value: "allow" | "decline") {
    saveAnalyticsPreference(value);
    setShowPreferences(false);
  }
  return (
    <>
      <button className="analytics-preferences" type="button" aria-expanded={open} aria-controls="analytics-options"
        onClick={() => setShowPreferences(!open)}>Analytics preferences</button>
      <aside id="analytics-options" className="analytics-options" aria-label="Optional website analytics" hidden={!open}>
        <strong>Help improve Mango Nation</strong>
        <p>Allow optional analytics to measure browsing and checkout activity. You can change your choice anytime.</p>
        <div>
          <button type="button" onClick={() => choose("decline")}>Decline analytics</button>
          <button type="button" onClick={() => choose("allow")}>Allow analytics</button>
        </div>
      </aside>
    </>
  );
}
