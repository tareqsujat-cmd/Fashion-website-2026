# Maison Noir — Luxury Fashion Ecommerce

A premium, editorial-grade fashion ecommerce front end inspired by the feel of high-end houses and Awwwards-calibre design. Built with original assets, clean architecture, and rich motion.

> All imagery uses free Lorem Picsum placeholders. No copyrighted assets, logos, products or text are used.

## Tech Stack

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript** (strict)
- **Tailwind CSS v4** (CSS-first design tokens in `globals.css`)
- **Motion** (Framer Motion) — reveals, page motion, microinteractions
- **GSAP + ScrollTrigger** — synced with smooth scroll
- **Lenis** — silky smooth scrolling
- **Vanta.js Clouds + Three.js** — fixed dark-navy animated background
- **Swiper** — product carousels
- **React Hook Form** — validated forms
- **Zustand** (persisted) — cart, wishlist, recently viewed, UI state
- **React Icons**

## Getting Started

```bash
npm install --legacy-peer-deps
npm run dev      # http://localhost:3000
npm run build    # production build
npm run start    # serve production build
npm run lint     # eslint
```

## Architecture

```
src/
├─ app/                     # Routes (home, shop, product/[slug], cart, wishlist,
│                           # about, contact, lookbook, faq) + sitemap/robots/loading/404
├─ components/
│  ├─ providers/            # Vanta background, Lenis, custom cursor, loading screen, scroll progress
│  ├─ layout/               # Navbar + mega menu, mobile menu, announcement bar,
│  │                        # footer, cart drawer, search overlay, floating actions
│  ├─ ui/                   # Reusable: Button (magnetic), ProductCard, QuickView, Reveal,
│  │                        # TextReveal, Counter, Marquee, Stars, Badge, Section, BeforeAfter…
│  ├─ sections/             # Homepage sections (hero, featured, rails, categories, editorial,
│  │                        # lookbook teaser, bestsellers, stats, reviews, instagram, newsletter)
│  ├─ shop/ product/ cart/ wishlist/ contact/ faq/   # page-specific clients
├─ lib/                     # types, products (dummy catalog + query helpers), constants, utils
├─ store/                   # Zustand stores
├─ hooks/                   # useMediaQuery, useMounted
└─ types/                   # ambient module declarations (vanta)
```

## Key Features

- **Vanta Clouds background** — fixed behind all content, dark navy, GPU-friendly, lazy-loaded with full cleanup, gradient + vignette + grain overlays for readability, reduced-motion fallback.
- **Smooth scroll** (Lenis) driving GSAP ScrollTrigger via one rAF loop.
- **Custom cursor** with magnetic buttons (desktop only, respects coarse pointers).
- **Luxury loading curtain**, scroll progress bar, animated page chrome.
- **Product experience** — hover image swap, quick view modal, wishlist, quick add, animated badges; full product page with magnifier zoom, sticky purchase, accordions, reviews, related, JSON-LD.
- **Shop** — category/size/colour/brand/price/availability filters, sorting, grid/list toggle, animated filtering, mobile filter drawer, URL-seeded filters.
- **Cart drawer + cart page** with free-shipping progress, promo codes, persisted state.
- **Extras** — recently viewed, search overlay, announcement bar, floating concierge + ambient audio toggle (off by default), before/after slider, fashion timeline, animated testimonials, premium FAQ, animated counters.
- **SEO** — metadata + Open Graph, dynamic sitemap, robots, canonical, structured data.
- **Accessibility** — semantic HTML, ARIA labels, keyboard-dismissible overlays, reduced-motion support.

## Notes

- Peer deps are installed with `--legacy-peer-deps` (some animation libs lag React 19 peer ranges).
- Replace Picsum placeholders in `src/lib/utils.ts` (`img()`) and seeds with real assets for production.
- `next.config.ts` uses `images.unoptimized` for placeholder speed; remove for real CDN images.
