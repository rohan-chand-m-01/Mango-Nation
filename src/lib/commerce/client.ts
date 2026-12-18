"use client";

import { useEffect, useState } from "react";
import { useBag } from "./bag";
import type { Delivery, Quote } from "./types";

export async function commercePost<T>(action: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/commerce/" + action, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
  });
  const data = await response.json();
  if (!response.ok || data.error) throw Object.assign(new Error(data.error || "Please try again."), { status: response.status });
  return data as T;
}
export function useQuote(delivery: Delivery, refresh = 0) {
  const items = useBag(state => state.items), coupon = useBag(state => state.coupon);
  const key = JSON.stringify({ lines: items.map(({ variantId, quantity }) => ({ variantId, quantity })), coupon, delivery });
  const [result, setResult] = useState<{ key: string; refresh: number; quote: Quote | null; error: string }>({ key: "", refresh, quote: null, error: "" });
  useEffect(() => {
    if (!items.length) return;
    const controller = new AbortController();
    commercePost<Quote>("quote", JSON.parse(key), controller.signal)
      .then(quote => setResult({ key, refresh, quote, error: "" }))
      .catch((e: Error) => { if (!controller.signal.aborted) setResult({ key, refresh, quote: null, error: e.message }); });
    return () => controller.abort();
  }, [key, refresh, items.length]);
  return result.key === key && result.refresh === refresh ? result : { quote: null, error: "" };
}
