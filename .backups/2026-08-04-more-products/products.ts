import type { Category, Product, ProductTag, Review } from "./types";
import { img, slugify } from "./utils";

const BRANDS = [
  "Tareq and Co",
  "Atelier Lumière",
  "Voss & Hart",
  "Cira Studio",
  "Novelle",
  "Saint Aurelle",
];

const COLORS = {
  noir: { name: "Noir", hex: "#0a0c10" },
  ivory: { name: "Ivory", hex: "#f4f1ea" },
  camel: { name: "Camel", hex: "#b08d57" },
  slate: { name: "Slate", hex: "#3a414b" },
  bordeaux: { name: "Bordeaux", hex: "#5b1a25" },
  sand: { name: "Sand", hex: "#cdbfa3" },
  forest: { name: "Forest", hex: "#273a30" },
  gold: { name: "Champagne", hex: "#c8a96a" },
};

interface Seed {
  name: string;
  category: Category;
  price: number;
  compareAtPrice?: number;
  brand?: string;
  tags?: ProductTag[];
  colors?: { name: string; hex: string }[];
  collection?: string;
  featured?: boolean;
  rating?: number;
  reviewCount?: number;
  /** Real, local photographs. When present these override the generated
      placeholder imagery (and short-circuit the 4-image contact sheet). */
  images?: string[];
  /** A description written for this exact garment, overriding the generic
      per-category copy — used for real products photographed in-house. */
  description?: string;
  /** Overrides the per-category materials line for real products. */
  materials?: string;
}

const SIZES_APPAREL = ["XS", "S", "M", "L", "XL"];
const SIZES_SHOE = ["36", "37", "38", "39", "40", "41", "42"];
const SIZES_ONE = ["One Size"];

const DESCRIPTIONS: Record<Category, string> = {
  Outerwear:
    "Cut from a sumptuous double-faced wool, this piece is sculpted to fall in clean, architectural lines. An investment silhouette designed to anchor a wardrobe for seasons to come.",
  Dresses:
    "A fluid, bias-cut silhouette that moves like liquid. Finished by hand in our atelier, it is the quiet statement for evenings that deserve presence without effort.",
  Knitwear:
    "Spun from grade-A cashmere and finished with a featherweight gauge, this knit delivers extraordinary softness with a refined, elongated drape.",
  Tailoring:
    "Precision tailoring with a relaxed shoulder and a clean, lengthening line. Constructed from a fine Italian wool blend with a half-canvas interior.",
  Denim:
    "Japanese selvedge denim with a considered, contemporary fit. Garment-dyed for depth and built to develop a personal patina over time.",
  Footwear:
    "Hand-lasted in a family-run workshop, this style pairs a sculpted last with full-grain leather and a leather-stacked sole for understated authority.",
  Accessories:
    "A finishing gesture rendered in the finest materials — designed to elevate, never to shout.",
  Bags:
    "Structured yet supple, this piece is crafted from vegetable-tanned leather with solid brass hardware and a suede-lined interior.",
  Hoodies:
    "A heavyweight cotton-fleece hood with a relaxed, dropped-shoulder cut and a bold graphic. Brushed soft on the inside, built to wear in and keep.",
  Sweatshirts:
    "A brushed cotton-fleece crewneck with a clean, easy body. Ribbed at the cuff and hem, cut to layer over anything.",
  "T-Shirts":
    "Soft combed-cotton with a printed graphic that holds its colour wash after wash. An everyday piece, cut relaxed.",
};

const DETAILS: Record<Category, string[]> = {
  Outerwear: [
    "Double-faced virgin wool, fully bonded",
    "Concealed placket with horn buttons",
    "Set-in sleeves with a relaxed shoulder",
    "Dry clean by a specialist only",
  ],
  Dresses: [
    "Bias-cut from sand-washed silk",
    "Adjustable French seams",
    "Hidden side zip",
    "Lined bodice for structure",
  ],
  Knitwear: [
    "100% grade-A Mongolian cashmere",
    "12-gauge knit for a fine hand",
    "Ribbed cuffs and hem",
    "Hand-linked seams",
  ],
  Tailoring: [
    "Half-canvas construction",
    "Italian super 120s wool blend",
    "Functional surgeon's cuffs",
    "Bemberg cupro lining",
  ],
  Denim: [
    "13.5oz Japanese selvedge",
    "Hidden rivets and chain-stitched hem",
    "Mid-rise, tapered leg",
    "Wash separately the first time",
  ],
  Footwear: [
    "Full-grain Italian calf leather",
    "Goodyear-welted leather sole",
    "Leather lining and insole",
    "Comes with a cotton dust bag",
  ],
  Accessories: [
    "Made from premium natural fibres",
    "Hand-rolled edges",
    "Subtle tonal house emblem",
    "Presented in a gift box",
  ],
  Bags: [
    "Vegetable-tanned full-grain leather",
    "Solid antique-brass hardware",
    "Microsuede-lined interior",
    "Detachable adjustable strap",
  ],
  Hoodies: [
    "Heavyweight brushed cotton fleece",
    "Relaxed, dropped-shoulder fit",
    "Lined drawcord hood and kangaroo pocket",
    "Screen-printed graphic",
  ],
  Sweatshirts: [
    "Brushed cotton-blend fleece",
    "Ribbed crew neck, cuffs and hem",
    "Relaxed everyday fit",
    "Wash cold, inside out",
  ],
  "T-Shirts": [
    "Soft combed cotton",
    "Relaxed crew-neck cut",
    "Colour-fast printed graphic",
    "Wash cold, inside out",
  ],
};

const SEEDS: Seed[] = [
  { name: "Aria Wool Wrap Coat", category: "Outerwear", price: 890, compareAtPrice: 1090, tags: ["Bestseller", "Trending"], colors: [COLORS.camel, COLORS.noir, COLORS.slate], featured: true, collection: "noir-edit", rating: 4.9, reviewCount: 214 },
  { name: "Halcyon Trench", category: "Outerwear", price: 720, tags: ["New"], colors: [COLORS.sand, COLORS.noir], featured: true, rating: 4.8, reviewCount: 96 },
  { name: "Noir Cocoon Overcoat", category: "Outerwear", price: 1180, tags: ["Limited"], colors: [COLORS.noir, COLORS.bordeaux], collection: "noir-edit", rating: 5.0, reviewCount: 58 },
  { name: "Selene Quilted Jacket", category: "Outerwear", price: 540, compareAtPrice: 680, tags: ["Sale", "Trending"], colors: [COLORS.forest, COLORS.noir], rating: 4.6, reviewCount: 142 },

  { name: "Liane Bias Slip Dress", category: "Dresses", price: 460, tags: ["Bestseller"], colors: [COLORS.noir, COLORS.bordeaux, COLORS.ivory], featured: true, rating: 4.9, reviewCount: 188 },
  { name: "Vesper Column Gown", category: "Dresses", price: 980, tags: ["Limited", "New"], colors: [COLORS.noir, COLORS.forest], rating: 5.0, reviewCount: 41 },
  { name: "Ondine Draped Midi", category: "Dresses", price: 520, tags: ["Trending"], colors: [COLORS.slate, COLORS.sand], rating: 4.7, reviewCount: 73 },
  { name: "Margot Tailored Shirtdress", category: "Dresses", price: 390, compareAtPrice: 480, tags: ["Sale"], colors: [COLORS.ivory, COLORS.noir], rating: 4.5, reviewCount: 110 },

  { name: "Cumulus Cashmere Sweater", category: "Knitwear", price: 480, tags: ["Bestseller", "New"], colors: [COLORS.ivory, COLORS.camel, COLORS.slate], featured: true, rating: 4.9, reviewCount: 260 },
  { name: "Mireille Ribbed Turtleneck", category: "Knitwear", price: 360, tags: ["Trending"], colors: [COLORS.noir, COLORS.bordeaux], rating: 4.8, reviewCount: 154 },
  { name: "Solene Oversized Knit", category: "Knitwear", price: 420, colors: [COLORS.sand, COLORS.forest], rating: 4.6, reviewCount: 88 },
  { name: "Aubin Cardigan Coat", category: "Knitwear", price: 560, compareAtPrice: 640, tags: ["Sale"], colors: [COLORS.camel, COLORS.noir], rating: 4.7, reviewCount: 67 },

  { name: "Étienne Relaxed Blazer", category: "Tailoring", price: 640, tags: ["Bestseller"], colors: [COLORS.noir, COLORS.slate], featured: true, collection: "noir-edit", rating: 4.9, reviewCount: 176 },
  { name: "Cassian Wide Trouser", category: "Tailoring", price: 390, tags: ["New", "Trending"], colors: [COLORS.noir, COLORS.sand], rating: 4.8, reviewCount: 132 },
  { name: "Lucien Double-Breasted Suit", category: "Tailoring", price: 1290, tags: ["Limited"], colors: [COLORS.slate, COLORS.noir], rating: 5.0, reviewCount: 39 },
  { name: "Noor Tailored Waistcoat", category: "Tailoring", price: 320, colors: [COLORS.noir, COLORS.bordeaux], rating: 4.6, reviewCount: 54 },

  { name: "Ridge Selvedge Jean", category: "Denim", price: 280, tags: ["Bestseller", "Trending"], colors: [COLORS.slate, COLORS.noir], rating: 4.8, reviewCount: 203 },
  { name: "Atlas Wide-Leg Denim", category: "Denim", price: 310, tags: ["New"], colors: [COLORS.slate], rating: 4.7, reviewCount: 91 },
  { name: "Indigo Trucker Jacket", category: "Denim", price: 360, compareAtPrice: 430, tags: ["Sale"], colors: [COLORS.slate, COLORS.noir], rating: 4.5, reviewCount: 76 },

  { name: "Verona Leather Loafer", category: "Footwear", price: 520, tags: ["Bestseller"], colors: [COLORS.noir, COLORS.camel], featured: true, rating: 4.9, reviewCount: 168 },
  { name: "Astrid Ankle Boot", category: "Footwear", price: 640, tags: ["New", "Trending"], colors: [COLORS.noir, COLORS.bordeaux], rating: 4.8, reviewCount: 124 },
  { name: "Lior Sculpted Heel", category: "Footwear", price: 580, tags: ["Limited"], colors: [COLORS.noir, COLORS.ivory], rating: 4.7, reviewCount: 63 },
  { name: "Pace Minimal Sneaker", category: "Footwear", price: 380, compareAtPrice: 450, tags: ["Sale"], colors: [COLORS.ivory, COLORS.noir], rating: 4.6, reviewCount: 142 },

  { name: "Lune Structured Tote", category: "Bags", price: 740, tags: ["Bestseller", "New"], colors: [COLORS.camel, COLORS.noir], featured: true, rating: 4.9, reviewCount: 197 },
  { name: "Orla Crossbody", category: "Bags", price: 520, tags: ["Trending"], colors: [COLORS.noir, COLORS.bordeaux], rating: 4.8, reviewCount: 113 },
  { name: "Hale Weekender", category: "Bags", price: 890, tags: ["Limited"], colors: [COLORS.camel, COLORS.slate], rating: 5.0, reviewCount: 44 },

  { name: "Sota Cashmere Scarf", category: "Accessories", price: 220, tags: ["Bestseller"], colors: [COLORS.camel, COLORS.noir, COLORS.bordeaux], rating: 4.9, reviewCount: 221 },
  { name: "Maren Leather Belt", category: "Accessories", price: 180, tags: ["New"], colors: [COLORS.noir, COLORS.camel], rating: 4.7, reviewCount: 88 },
  { name: "Celeste Silk Foulard", category: "Accessories", price: 160, compareAtPrice: 210, tags: ["Sale", "Trending"], colors: [COLORS.gold, COLORS.ivory], rating: 4.6, reviewCount: 95 },

  /* ── Real, photographed-in-house pieces (2026-07). Prices are provisional —
     set the real numbers in the admin panel. price is in USD source units;
     × 12, rounded to ৳50, is what the seed writes to the database. ──────────── */
  {
    name: "Sable Checked Overshirt",
    category: "Outerwear",
    price: 250, // ≈ ৳3,000
    brand: "Tareq and Co",
    tags: ["New"],
    colors: [{ name: "Blue Check", hex: "#3d5a80" }],
    rating: 4.8,
    reviewCount: 12,
    images: ["/products/sable-checked-overshirt.jpg"],
    materials: "Brushed cotton flannel",
    description:
      "A relaxed brushed-cotton overshirt in a soft blue check, cut easy for layering over a tee. Worn open or knotted at the waist, it is the piece the wardrobe reaches for on the in-between days.",
  },
  {
    name: "Onyx Textured Overshirt",
    category: "Outerwear",
    price: 225, // ≈ ৳2,700
    brand: "Tareq and Co",
    tags: ["New"],
    colors: [COLORS.noir],
    rating: 4.7,
    reviewCount: 9,
    images: ["/products/onyx-textured-overshirt.jpg"],
    materials: "Textured cotton blend",
    description:
      "A textured black camp-collar overshirt in a light, breathable weave. Draped and unstructured, finished with tonal buttons — quiet presence, worn with nothing more than a white tank beneath.",
  },
  {
    name: "Isla Checked Overshirt",
    category: "Outerwear",
    price: 275, // ≈ ৳3,300
    brand: "Tareq and Co",
    tags: ["New"],
    colors: [{ name: "Teal Check", hex: "#2a6f6b" }],
    rating: 4.8,
    reviewCount: 7,
    images: ["/products/isla-checked-overshirt.jpg"],
    materials: "Cotton flannel",
    description:
      "A soft teal-and-black check flannel with a generous, relaxed body. Made to be thrown over anything — a crop and wide trousers, or denim — and genuinely lived in.",
  },
  {
    name: "Dune Cotton Overshirt",
    category: "Outerwear",
    price: 300, // ≈ ৳3,600
    brand: "Tareq and Co",
    tags: ["New"],
    featured: true,
    colors: [COLORS.sand],
    rating: 4.9,
    reviewCount: 11,
    images: ["/products/dune-cotton-overshirt.jpg"],
    materials: "Cotton twill",
    description:
      "An oversized cotton overshirt in warm sand, with a soft collar and a clean button placket. The effortless layer between casual and considered — worn here over black, with pleated trousers.",
  },

  /* ── The lookbook line, now sellable (2026-08). Each piece uses its three
     real lookbook views. Prices are provisional streetwear-band numbers — set
     the real ones in admin. price is USD source units (× 12, rounded to ৳50). */
  {
    name: "Revenge Graphic Hoodie", category: "Hoodies", price: 175, tags: ["New"], featured: true,
    colors: [{ name: "Heather Grey", hex: "#b7b2a8" }], rating: 4.9, reviewCount: 34,
    images: ["/lookbook/1.1.avif", "/lookbook/1.2.avif", "/lookbook/1.3.avif"],
    materials: "Heavyweight brushed cotton fleece",
    description: "A heavyweight grey hood with an oversized razor-script back graphic that runs down one sleeve. Dropped shoulders, brushed soft inside — the piece the wardrobe reaches for on a cold rooftop.",
  },
  {
    name: "Chevron Crewneck Sweatshirt", category: "Sweatshirts", price: 155, tags: ["Trending"],
    colors: [{ name: "Cream", hex: "#e6dcc3" }], rating: 4.7, reviewCount: 21,
    images: ["/lookbook/2.1.avif", "/lookbook/2.2.avif", "/lookbook/2.3.avif"],
    materials: "Brushed cotton-blend fleece",
    description: "A cream crewneck cut clean, with a bold navy-and-teal chevron across the chest. Ribbed at the cuff and hem, relaxed and made to layer.",
  },
  {
    name: "Inferno Flame Hoodie", category: "Hoodies", price: 180, tags: ["New"],
    colors: [COLORS.noir], rating: 4.8, reviewCount: 27,
    images: ["/lookbook/3.1.avif", "/lookbook/3.2.avif", "/lookbook/3.3.avif"],
    materials: "Heavyweight brushed cotton fleece",
    description: "A black hood engulfed in a coral flame print that climbs one sleeve. Heavy, warm, and impossible to miss.",
  },
  {
    name: "Varsity Half-Zip Sweatshirt", category: "Sweatshirts", price: 165, tags: ["Limited"],
    colors: [COLORS.ivory], rating: 4.7, reviewCount: 18,
    images: ["/lookbook/4.1.avif", "/lookbook/4.2.avif", "/lookbook/4.3.avif"],
    materials: "Brushed cotton-blend fleece",
    description: "An ivory half-zip with a forest-green collar and a racing stripe down the arm. A quiet nod to varsity, cut for now.",
  },
  {
    name: "Remember Nothing Hoodie", category: "Hoodies", price: 175, tags: ["Bestseller"],
    colors: [{ name: "Red", hex: "#b0343a" }], rating: 4.9, reviewCount: 41,
    images: ["/lookbook/5.1.avif", "/lookbook/5.2.avif", "/lookbook/5.3.avif"],
    materials: "Heavyweight brushed cotton fleece",
    description: "A vivid red hood with a photographic 'Remember Nothing' back print. Loud on the rail, easy on the back.",
  },
  {
    name: "Thunder Storm Sweatshirt", category: "Sweatshirts", price: 160, tags: ["Trending"],
    colors: [COLORS.noir], rating: 4.8, reviewCount: 29,
    images: ["/lookbook/6.1.avif", "/lookbook/6.2.avif", "/lookbook/6.3.avif"],
    materials: "Brushed cotton-blend fleece",
    description: "A black crewneck struck through with purple lightning and a 'Thunder' chest hit. Bold graphic, soft hand.",
  },
  {
    name: "Mind Maze Hoodie", category: "Hoodies", price: 170, tags: ["Trending"],
    colors: [COLORS.ivory], rating: 4.7, reviewCount: 23,
    images: ["/lookbook/7.1.avif", "/lookbook/7.2.avif", "/lookbook/7.3.avif"],
    materials: "Heavyweight brushed cotton fleece",
    description: "A white hood swallowed in a black op-art swirl asking 'Do You Know Who You Are?'. A talking piece, brushed soft within.",
  },
  {
    name: "Eighty-Seven Hoodie", category: "Hoodies", price: 180, tags: ["Bestseller"], featured: true,
    colors: [COLORS.noir], rating: 4.9, reviewCount: 52,
    images: ["/lookbook/8.1.avif", "/lookbook/8.2.avif", "/lookbook/8.3.avif"],
    materials: "Heavyweight brushed cotton fleece",
    description: "A clean black hood with an outlined '87' across the chest. The everyday heavyweight that goes with everything.",
  },
  {
    name: "Carbon Snap Overshirt", category: "Outerwear", price: 215, tags: ["Limited"],
    colors: [COLORS.noir], rating: 4.8, reviewCount: 16,
    images: ["/lookbook/9.1.avif", "/lookbook/9.2.avif", "/lookbook/9.3.avif"],
    materials: "Textured cotton",
    description: "A black textured overshirt with pearl snaps and a boxy, unstructured cut. Worn open over a white tee — a shirt-jacket for the in-between.",
  },
  {
    name: "Botanic Blue Oversized Tee", category: "T-Shirts", price: 95, tags: ["New"],
    colors: [{ name: "Lilac", hex: "#c7c1de" }], rating: 4.7, reviewCount: 19,
    images: ["/lookbook/10.1.avif", "/lookbook/10.2.avif", "/lookbook/10.3.avif"],
    materials: "Soft combed cotton",
    description: "An oversized lilac tee with a blue lino-cut botanical print — a courtyard of palms and lanterns. Soft, roomy, easy.",
  },
  {
    name: "Flower Land Graphic Tee", category: "T-Shirts", price: 92, tags: ["New"], featured: true,
    colors: [{ name: "Sage", hex: "#9caf88" }], rating: 4.8, reviewCount: 26,
    images: ["/lookbook/11.1.avif", "/lookbook/11.2.avif", "/lookbook/11.3.avif"],
    materials: "Soft combed cotton",
    description: "A sage boxy tee with a painterly 'Flower Land — Blooming Paradise' print. Relaxed cut, everyday soft.",
  },
  {
    name: "Love Forever Long-Sleeve Tee", category: "T-Shirts", price: 98, tags: ["Trending"],
    colors: [COLORS.bordeaux], rating: 4.6, reviewCount: 14,
    images: ["/lookbook/12.1.avif", "/lookbook/12.2.avif", "/lookbook/12.3.avif"],
    materials: "Soft combed cotton",
    description: "A maroon long-sleeve with a soft puff 'Love Forever' script. A fitted, everyday layer.",
  },
  {
    name: "Blooming Paradise Tee", category: "T-Shirts", price: 95, tags: ["Bestseller"],
    colors: [COLORS.noir], rating: 4.8, reviewCount: 31,
    images: ["/lookbook/13.1.avif", "/lookbook/13.2.avif", "/lookbook/13.3.avif"],
    materials: "Soft combed cotton",
    description: "A black tee with a vivid 'Blooming Paradise' floral panel. Relaxed cut, colour-fast print.",
  },
  {
    name: "Carnival's Magic Tee", category: "T-Shirts", price: 95, tags: ["New"], featured: true,
    colors: [{ name: "Blush", hex: "#f0cdd4" }], rating: 4.8, reviewCount: 28,
    images: ["/lookbook/14.1.avif", "/lookbook/14.2.avif"],
    materials: "Soft combed cotton",
    description: "A blush tee with an abstract 'Carnival's Magic' print in confetti brights. Roomy, soft, made to move.",
  },
  {
    name: "Faded Bloom Print Tee", category: "T-Shirts", price: 92,
    colors: [COLORS.ivory], rating: 4.5, reviewCount: 11,
    images: ["/lookbook/15.1.avif", "/lookbook/15.2.avif", "/lookbook/15.3.avif"],
    materials: "Soft combed cotton",
    description: "A white tee scattered with a faded photographic bloom print. Quietly graphic, everyday soft.",
  },
  {
    name: "Folk Pocket Tee", category: "T-Shirts", price: 98, tags: ["New"],
    colors: [{ name: "Blush", hex: "#f0cdd4" }], rating: 4.7, reviewCount: 17,
    images: ["/lookbook/16.1.avif", "/lookbook/16.2.avif", "/lookbook/16.3.avif"],
    materials: "Soft combed cotton",
    description: "An oversized blush tee with a hand-blocked blue folk motif on the chest pocket. Relaxed and easy.",
  },
  {
    name: "Heartbeat Graphic Tee", category: "T-Shirts", price: 95, tags: ["Bestseller"],
    colors: [COLORS.ivory], rating: 4.8, reviewCount: 33,
    images: ["/lookbook/17.1.avif", "/lookbook/17.2.avif", "/lookbook/17.3.avif"],
    materials: "Soft combed cotton",
    description: "A white tee with a burst of hearts and a hidden line — 'you make my heart skip a beat'. Soft, relaxed, sweet.",
  },
  {
    name: "Wishful Dream Tee", category: "T-Shirts", price: 95, tags: ["Trending"],
    colors: [{ name: "Blush", hex: "#f0cdd4" }], rating: 4.7, reviewCount: 22,
    images: ["/lookbook/18.1.avif", "/lookbook/18.2.avif", "/lookbook/18.3.avif"],
    materials: "Soft combed cotton",
    description: "A blush tee with a pop-art dreamer and a wraparound line — 'a dream is a wish your heart makes'. Playful, soft, everyday.",
  },
];

function sizesFor(category: Category): string[] {
  if (category === "Footwear") return SIZES_SHOE;
  if (category === "Accessories" || category === "Bags") return SIZES_ONE;
  return SIZES_APPAREL;
}

export const PRODUCTS: Product[] = SEEDS.map((s, i) => {
  const slug = slugify(s.name);
  const imgCount = 4;
  return {
    id: `p-${i + 1}`,
    slug,
    name: s.name,
    // The `!` are safe and necessary: a modulo into a non-empty array can never
    // be undefined, but `noUncheckedIndexedAccess` (enabled for server code,
    // which now imports this file) cannot prove that. Asserting is honest here;
    // silently widening the Product type to allow `undefined` would not be.
    brand: s.brand ?? BRANDS[i % BRANDS.length]!,
    category: s.category,
    price: s.price,
    compareAtPrice: s.compareAtPrice,
    currency: "USD",
    description: s.description ?? DESCRIPTIONS[s.category],
    details: DETAILS[s.category],
    materials: s.materials ?? DETAILS[s.category][0]!,
    care: "Handle with care. Professional cleaning recommended to preserve the integrity of natural fibres.",
    shipping:
      "Complimentary delivery across Bangladesh on orders over ৳5,000. Dispatched within 24 hours and delivered in signature Tareq and Co packaging within 2–4 business days. Cash on delivery available.",
    images:
      s.images ??
      Array.from({ length: imgCount }, (_, k) => img(`${slug}-${k}`, 900, 1200)),
    colors: s.colors ?? [COLORS.noir, COLORS.ivory],
    sizes: sizesFor(s.category),
    tags: s.tags ?? [],
    rating: s.rating ?? 4.7,
    reviewCount: s.reviewCount ?? 60,
    inStock: true,
    // Empty: this file is now only the SEED source for the database. The
    // storefront reads variants from Postgres via the public DAL, where they
    // have real ids. Nothing renders from this array any more.
    variants: [],
    featured: s.featured,
    collection: s.collection,
  };
});

/* ---------------- Query helpers ---------------- */

export const CATEGORIES: Category[] = [
  "Outerwear",
  "Dresses",
  "Knitwear",
  "Tailoring",
  "Denim",
  "Footwear",
  "Bags",
  "Accessories",
];

export const ALL_TAGS: ProductTag[] = [
  "New",
  "Bestseller",
  "Trending",
  "Limited",
  "Sale",
];

export const ALL_SIZES = ["XS", "S", "M", "L", "XL", "36", "38", "40", "42", "One Size"];

export const ALL_BRANDS = Array.from(new Set(PRODUCTS.map((p) => p.brand)));

export const ALL_COLORS = Array.from(
  new Map(
    PRODUCTS.flatMap((p) => p.colors).map((c) => [c.name, c]),
  ).values(),
);

export const PRICE_BOUNDS = {
  min: Math.min(...PRODUCTS.map((p) => p.price)),
  max: Math.max(...PRODUCTS.map((p) => p.price)),
};

export function getProductBySlug(slug: string): Product | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

export function getByTag(tag: ProductTag, limit?: number): Product[] {
  const list = PRODUCTS.filter((p) => p.tags.includes(tag));
  return limit ? list.slice(0, limit) : list;
}

export function getFeatured(limit = 6): Product[] {
  return PRODUCTS.filter((p) => p.featured).slice(0, limit);
}

export function getByCategory(category: Category, limit?: number): Product[] {
  const list = PRODUCTS.filter((p) => p.category === category);
  return limit ? list.slice(0, limit) : list;
}

export function getRelated(product: Product, limit = 4): Product[] {
  return PRODUCTS.filter(
    (p) => p.category === product.category && p.id !== product.id,
  )
    .concat(PRODUCTS.filter((p) => p.category !== product.category))
    .slice(0, limit);
}

export function searchProducts(query: string): Product[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  return PRODUCTS.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q),
  ).slice(0, 8);
}

/* ---------------- Editorial / categories ---------------- */

export const CATEGORY_CARDS = [
  { category: "Outerwear" as Category, label: "Outerwear", count: getByCategory("Outerwear").length, seed: "cat-outerwear" },
  { category: "Tailoring" as Category, label: "Tailoring", count: getByCategory("Tailoring").length, seed: "cat-tailoring" },
  { category: "Knitwear" as Category, label: "Knitwear", count: getByCategory("Knitwear").length, seed: "cat-knitwear" },
  { category: "Dresses" as Category, label: "Dresses", count: getByCategory("Dresses").length, seed: "cat-dresses" },
  { category: "Footwear" as Category, label: "Footwear", count: getByCategory("Footwear").length, seed: "cat-footwear" },
  { category: "Bags" as Category, label: "Bags & Accessories", count: getByCategory("Bags").length, seed: "cat-bags" },
];

export const REVIEWS: Review[] = [
  { id: "r1", name: "Isabelle Moreau", location: "Dhaka, BD", rating: 5, title: "The coat of a lifetime", body: "The Aria wrap coat is extraordinary — the weight, the drape, the finish. It has become the cornerstone of my winter wardrobe. Worth every cent.", date: "2 weeks ago" },
  { id: "r2", name: "Daniel Whitfield", location: "London, UK", rating: 5, title: "Tailoring done right", body: "The Étienne blazer fits like it was made for me. The half-canvas construction is something you can feel immediately. Impeccable.", date: "1 month ago" },
  { id: "r3", name: "Sofia Marchetti", location: "Milan, IT", rating: 5, title: "Quiet, confident luxury", body: "Nothing here shouts, and that is exactly the point. The cashmere is the softest I have owned. The packaging alone is a gift.", date: "3 weeks ago" },
  { id: "r4", name: "Amara Osei", location: "New York, US", rating: 4, title: "Beautiful, runs slightly long", body: "The Liane slip dress is stunning on. I sized down and it was perfect. The silk feels incredible against the skin.", date: "1 week ago" },
  { id: "r5", name: "Henrik Lund", location: "Copenhagen, DK", rating: 5, title: "Investment pieces", body: "I have bought three pieces now and each one has exceeded expectations. This is how clothing used to be made.", date: "2 months ago" },
  { id: "r6", name: "Lucía Fernández", location: "Madrid, ES", rating: 5, title: "Customer care is unmatched", body: "An issue with sizing was resolved within hours, with genuine warmth. The Verona loafers are divine.", date: "5 days ago" },
];

export const FAQS = [
  { q: "How should I choose my size?", a: "Each product page includes a detailed size guide with garment measurements. Our pieces are designed with a considered, contemporary fit — when between sizes, we recommend sizing down for tailoring and up for outerwear. Our client advisors are available for personalised guidance." },
  { q: "What is your shipping policy?", a: "We deliver across Bangladesh, with complimentary delivery on orders over ৳5,000. Orders are dispatched within 24 hours and typically arrive within 2–4 business days, presented in signature Tareq and Co packaging. Cash on delivery is available." },
  { q: "Can I return or exchange an item?", a: "Yes. We offer complimentary returns within 30 days of delivery. Items must be unworn, with original tags and packaging intact. Made-to-order and final-sale pieces are exempt." },
  { q: "How do I care for my garments?", a: "Each piece arrives with bespoke care instructions. As a rule, we recommend professional cleaning for tailoring and outerwear, and gentle hand-washing for knitwear to preserve the integrity of natural fibres." },
  { q: "Are your materials ethically sourced?", a: "Absolutely. We partner exclusively with certified mills and family-run workshops. Our wool is mulesing-free, our cashmere is traceable, and our leather is vegetable-tanned. Sustainability is woven into every decision." },
  { q: "Do you offer made-to-measure services?", a: "Select tailoring and outerwear can be commissioned made-to-measure through our atelier. Please contact our client care team to arrange a private consultation." },
];

export const BRAND_PARTNERS = [
  "TAREQ AND CO",
  "ATELIER LUMIÈRE",
  "VOSS & HART",
  "CIRA STUDIO",
  "NOVELLE",
  "SAINT AURELLE",
];
