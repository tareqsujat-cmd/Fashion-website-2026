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
          const existing = state.lines.find((l) => l.id === id);
          if (existing) {
            return {
              isOpen: true,
              lines: state.lines.map((l) =>
                l.id === id ? { ...l, quantity: l.quantity + quantity } : l,
              ),
            };
          }
          return {
            isOpen: true,
            lines: [...state.lines, { ...line, id, quantity }],
          };
        }),
      remove: (id) =>
        set((state) => ({ lines: state.lines.filter((l) => l.id !== id) })),
      setQuantity: (id, quantity) =>
        set((state) => ({
          lines: state.lines
            .map((l) => (l.id === id ? { ...l, quantity } : l))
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
      // Key bumped for the BDT migration. Carts persisted under the old key hold
      // USD prices and legacy product ids ("p-1"), which no longer resolve — a
      // silently mispriced cart is far worse than an empty one.
      name: "tc-cart-v2",
      storage: createJSONStorage(() => localStorage),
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
interface RecentState {
  ids: string[];
  push: (id: string) => void;
}

export const useRecentlyViewed = create<RecentState>()(
  persist(
    (set) => ({
      ids: [],
      push: (id) =>
        set((state) => ({
          ids: [id, ...state.ids.filter((x) => x !== id)].slice(0, 8),
        })),
    }),
    { name: "tc-recent-v2", storage: createJSONStorage(() => localStorage) },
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
