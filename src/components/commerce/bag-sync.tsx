"use client";

import { useEffect } from "react";
import { useBag } from "@/lib/commerce/bag";
import { commercePost } from "@/lib/commerce/client";
import type { CartItem } from "@/lib/commerce/types";

type SavedBag = { user: null } | { user: string; revision: number; items: CartItem[]; wishlist: string[] };
export function BagSync() {
  useEffect(() => {
    void useBag.persist.rehydrate();
    let stopped = false, pending = false, busy = false;
    let revision = 0, identity: string | null = null, unsubscribe: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function save() {
      if (stopped || !identity || busy) return;
      busy = true;
      try {
        while (pending && !stopped) {
          pending = false;
          const { items, wishlist } = useBag.getState();
          const result = await commercePost<{ revision: number }>("bag", { revision, lines: items.map(({ variantId, quantity }) => ({ variantId, quantity })), wishlist });
          revision = result.revision;
        }
      } catch (error) {
        if (error instanceof Error && "status" in error && error.status === 409) await load();
        else pending = true;
      } finally { busy = false; }
    }
    async function load() {
      try {
        const response = await fetch("/api/commerce/bag", { cache: "no-store" });
        if (!response.ok) return;
        const remote: SavedBag = await response.json();
        if (stopped) return;
        unsubscribe?.();
        const owner = localStorage.getItem("mn-bag-owner");
        identity = remote.user;
        if (remote.user === null) {
          if (owner) useBag.setState({ items: [], wishlist: [], coupon: "" });
          localStorage.removeItem("mn-bag-owner");
          return;
        }
        revision = remote.revision;
        const guest = owner === null ? useBag.getState() : { items: [], wishlist: [] };
        const merged = new Map(remote.items.map(line => [line.variantId, line]));
        for (const line of guest.items) {
          const previous = merged.get(line.variantId);
          merged.set(line.variantId, previous ? { ...previous, quantity: Math.min(previous.available || 1, 99, Math.max(previous.quantity, line.quantity)) } : line);
        }
        useBag.setState({ items: [...merged.values()], wishlist: [...new Set([...remote.wishlist, ...guest.wishlist])], coupon: owner && owner !== remote.user ? "" : useBag.getState().coupon });
        localStorage.setItem("mn-bag-owner", remote.user);
        unsubscribe = useBag.subscribe((next, prev) => {
          if (next.items !== prev.items || next.wishlist !== prev.wishlist) { pending = true; clearTimeout(timer); timer = setTimeout(save, 150); }
        });
        if (guest.items.length || guest.wishlist.length) { pending = true; await save(); }
      } catch { /* The local bag remains usable during a connection interruption. */ }
    }
    void load();
    const online = () => { if (pending) void save(); else void load(); };
    window.addEventListener("online", online);
    window.addEventListener("mn-auth-change", load);
    return () => { stopped = true; clearTimeout(timer); unsubscribe?.(); window.removeEventListener("online", online); window.removeEventListener("mn-auth-change", load); };
  }, []);
  return null;
}
