export type Category =
  | "Outerwear"
  | "Dresses"
  | "Knitwear"
  | "Tailoring"
  | "Denim"
  | "Footwear"
  | "Accessories"
  | "Bags"
  | "Hoodies"
  | "Sweatshirts"
  | "T-Shirts"
  | "Shirts";

export type ProductTag = "New" | "Bestseller" | "Trending" | "Limited" | "Sale";

export interface ProductColor {
  name: string;
  hex: string;
}

/** A sellable variant — the thing a customer actually buys. */
export interface ProductVariantLite {
  id: string;
  sku: string;
  size: string;
  colorName: string;
  /** Whole taka (major units), for display. */
  price: number;
  available: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: Category;
  price: number;
  compareAtPrice?: number;
  currency: string;
  description: string;
  details: string[];
  materials: string;
  care: string;
  shipping: string;
  images: string[];
  colors: ProductColor[];
  sizes: string[];
  tags: ProductTag[];
  rating: number;
  reviewCount: number;
  inStock: boolean;
  featured?: boolean;
  collection?: string;
  /** Epoch ms of when the product was created — for newest-first ordering. */
  createdAt?: number;
  /** Every sellable size × colour, each with its own id, price and stock. */
  variants: ProductVariantLite[];
}

export interface CartLine {
  id: string; // composite key product+size+color
  /** The sellable unit. Checkout prices by this, and by nothing else. */
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  brand: string;
  image: string;
  price: number;
  size: string;
  color: string;
  quantity: number;
  /**
   * Stock at the moment of adding — the drawer's quantity ceiling, so a
   * customer is never invited to reach for what isn't there. Optional
   * because carts persisted before this field exist; those fall back to
   * the server-side per-line maximum. Checkout re-verifies regardless.
   */
  available?: number;
}

export interface Review {
  id: string;
  name: string;
  location: string;
  rating: number;
  title: string;
  body: string;
  date: string;
  /** The piece they bought — shown as a tag on the review card. */
  product?: string;
}
