"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { trackWebsiteEvent } from "@/lib/analytics/browser";
import type { CartItem, CartItemInput } from "./types";

interface Bag {
  items: CartItem[];
  wishlist: string[];
  coupon: string;
  isOpen: boolean;
  add: (item: CartItemInput, quantity?: number, openDrawer?: boolean) => void;
  change: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  setOpen: (open: boolean) => void;
  setCoupon: (coupon: string) => void;
  toggleWishlist: (slug: string) => void;
  clearCart: () => void;
}
export const useBag = create<Bag>()(persist((set) => ({
  items: [], wishlist: [], coupon: "", isOpen: false,
  add: (item, quantity = 1, openDrawer = true) => set(state => {
    if (item.available < 1 || !Number.isInteger(quantity) || quantity < 1) return state;
    const existing = state.items.find(line => line.variantId === item.variantId);
    const next = { ...item, quantity: Math.min(item.available, 99, (existing?.quantity ?? 0) + quantity) };
    const items = existing ? state.items.map(line => line.variantId === item.variantId ? next : line) : [...state.items, next];
    if (next.quantity > (existing?.quantity ?? 0)) trackWebsiteEvent("cart_add");
    return { items, isOpen: openDrawer || state.isOpen };
  }),
  change: (variantId, quantity) => set(state => ({
    items: state.items.map(line => line.variantId === variantId ? { ...line, quantity: Math.max(1, Math.min(line.available, 99, quantity)) } : line),
  })),
  remove: (variantId) => set(state => ({ items: state.items.filter(line => line.variantId !== variantId) })),
  setOpen: isOpen => set({ isOpen }), setCoupon: coupon => set({ coupon }),
  toggleWishlist: slug => set(state => ({
    wishlist: state.wishlist.includes(slug) ? state.wishlist.filter(item => item !== slug) : [...state.wishlist, slug],
  })),
  clearCart: () => set({ items: [], coupon: "", isOpen: false }),
}), {
  name: "mango-nation-bag-v1", skipHydration: true,
  partialize: ({ items, wishlist, coupon }) => ({ items, wishlist, coupon }),
}));
