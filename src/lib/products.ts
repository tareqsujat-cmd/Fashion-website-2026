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
    description: DESCRIPTIONS[s.category],
    details: DETAILS[s.category],
    materials: DETAILS[s.category][0]!,
    care: "Handle with care. Professional cleaning recommended to preserve the integrity of natural fibres.",
    shipping:
      "Complimentary delivery across Bangladesh on orders over ৳5,000. Dispatched within 24 hours and delivered in signature Tareq and Co packaging within 2–4 business days. Cash on delivery available.",
    images: Array.from({ length: imgCount }, (_, k) =>
      img(`${slug}-${k}`, 900, 1200),
    ),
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
