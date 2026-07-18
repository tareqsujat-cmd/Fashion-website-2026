"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { CartLine, Product } from "@/lib/types";

/* ============================================================
   Cart store
   ============================================================ */
interface CartState {
  lines: CartLine[];
  isOpen: boolean;
  add: (line: Omit<CartLine, "id" | "quantity">, quantity?: number) => void;
  remove: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  clear: () => void;
  open: () => void;
  close: () => void;
  toggle: () => void;
  count: () => number;
  subtotal: () => number;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      isOpen: false,
      add: (line, quantity = 1) =>
        set((state) => {
          const id = `${line.productId}-${line.size}-${line.color}`;
          // Ceiling: real stock when known, and never above the server's
          // per-line maximum (10). The drawer must not invite quantities
          // checkout will refuse.
          const cap = Math.min(line.available ?? 10, 10);
          const existing = state.lines.find((l) => l.id === id);
          if (existing) {
            return {
              isOpen: true,
              lines: state.lines.map((l) =>
                l.id === id
                  ? { ...l, quantity: Math.min(l.quantity + quantity, cap) }
                  : l,
              ),
            };
          }
          return {
            isOpen: true,
            lines: [...state.lines, { ...line, id, quantity: Math.min(quantity, cap) }],
          };
        }),
      remove: (id) =>
        set((state) => ({ lines: state.lines.filter((l) => l.id !== id) })),
      setQuantity: (id, quantity) =>
        set((state) => ({
          lines: state.lines
            .map((l) =>
              l.id === id
                ? { ...l, quantity: Math.min(quantity, Math.min(l.available ?? 10, 10)) }
                : l,
            )
            .filter((l) => l.quantity > 0),
        })),
      clear: () => set({ lines: [] }),
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      toggle: () => set((s) => ({ isOpen: !s.isOpen })),
      count: () => get().lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: () => get().lines.reduce((n, l) => n + l.price * l.quantity, 0),
    }),
    {
      // v3: CartLine gained `variantId`. A line without one cannot be priced by
      // checkout at all, so an old cart is not merely stale — it is unusable.
      // v2 was the BDT migration (old carts held USD prices and dead "p-1" ids).
      // Dropping a stale cart is far better than a silently broken checkout.
      name: "tc-cart-v3",
      storage: createJSONStorage(() => localStorage),

      /**
       * Persist the CART, not the UI.
       *
       * `isOpen` was being written to localStorage along with the lines, so the
       * drawer's open state survived a reload: add an item, close the browser,
       * come back — and the drawer was still hanging open over the page. Worse,
       * it covered the checkout form entirely. Only `lines` is durable state;
       * whether a panel happens to be open is not.
       */
      partialize: (state) => ({ lines: state.lines }),
    },
  ),
);

/* ============================================================
   Wishlist store
   ============================================================ */
interface WishlistState {
  ids: string[];
  toggle: (id: string) => void;
  has: (id: string) => boolean;
  clear: () => void;
}

export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) =>
        set((state) => ({
          ids: state.ids.includes(id)
            ? state.ids.filter((x) => x !== id)
            : [...state.ids, id],
        })),
      has: (id) => get().ids.includes(id),
      clear: () => set({ ids: [] }),
    }),
    { name: "tc-wishlist-v2", storage: createJSONStorage(() => localStorage) },
  ),
);

/* ============================================================
   Recently viewed
   ============================================================ */

/**
 * Snapshot, not just an id: the rail renders straight from localStorage
 * with no server round-trip, the same way the cart carries its lines.
 * v3 — the id-only v2 could not be rendered without refetching.
 */
export interface RecentItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  image: string;
  price: number;
}

interface RecentState {
  items: RecentItem[];
  push: (item: RecentItem) => void;
}

export const useRecentlyViewed = create<RecentState>()(
  persist(
    (set) => ({
      items: [],
      push: (item) =>
        set((state) => ({
          items: [item, ...state.items.filter((x) => x.id !== item.id)].slice(0, 8),
        })),
    }),
    { name: "tc-recent-v3", storage: createJSONStorage(() => localStorage) },
  ),
);

/* ============================================================
   UI store (search overlay, quick view, mobile menu)
   ============================================================ */
interface UIState {
  searchOpen: boolean;
  menuOpen: boolean;
  quickView: Product | null;
  setSearch: (v: boolean) => void;
  setMenu: (v: boolean) => void;
  setQuickView: (p: Product | null) => void;
}

export const useUI = create<UIState>((set) => ({
  searchOpen: false,
  menuOpen: false,
  quickView: null,
  setSearch: (v) => set({ searchOpen: v }),
  setMenu: (v) => set({ menuOpen: v }),
  setQuickView: (p) => set({ quickView: p }),
}));
