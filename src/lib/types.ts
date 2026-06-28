export type Category =
  | "Outerwear"
  | "Dresses"
  | "Knitwear"
  | "Tailoring"
  | "Denim"
  | "Footwear"
  | "Accessories"
  | "Bags";

export type ProductTag = "New" | "Bestseller" | "Trending" | "Limited" | "Sale";

export interface ProductColor {
  name: string;
  hex: string;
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
}

export interface CartLine {
  id: string; // composite key product+size+color
  productId: string;
  slug: string;
  name: string;
  brand: string;
  image: string;
  price: number;
  size: string;
  color: string;
  quantity: number;
}

export interface Review {
  id: string;
  name: string;
  location: string;
  rating: number;
  title: string;
  body: string;
  date: string;
}
