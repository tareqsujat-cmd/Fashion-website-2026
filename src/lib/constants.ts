export const SITE = {
  name: "Tareq and Co",
  shortName: "TAREQ & CO",
  tagline: "Wear It Loud",
  description:
    "Tareq and Co is a Dhaka streetwear label — heavyweight graphic hoodies, oversized printed tees and easy overshirts, dropped in small runs and delivered across Bangladesh.",
  // Set NEXT_PUBLIC_SITE_URL in the host's env (e.g. Vercel) to your real
  // domain so canonical URLs, OpenGraph and the sitemap use it in production.
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://tareq-and-co.example.com",
  locale: "en_US",
  email: "tareq.sujat@g.bracu.ac.bd",
  phone: "+880 1998-576655",
  /** wa.me format: country code, no leading zero, digits only. */
  whatsapp: "8801998576655",
  address: "Dhaka, Bangladesh",
};

export const ANNOUNCEMENTS = [
  "Free delivery across Bangladesh on orders over ৳5,000",
  "New drop live — printed in small runs, gone when they're gone",
  "Cash on delivery, right across Bangladesh",
  "Heavyweight cotton · bold prints · oversized fits",
];

export interface NavLink {
  label: string;
  href: string;
}

export interface MegaColumn {
  title: string;
  links: NavLink[];
}

export interface NavItem {
  label: string;
  href: string;
  columns?: MegaColumn[];
  featured?: { title: string; subtitle: string; href: string; seed: string };
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Shop",
    href: "/shop",
    columns: [
      {
        title: "Women",
        links: [
          { label: "Outerwear", href: "/shop?category=Outerwear" },
          { label: "Dresses", href: "/shop?category=Dresses" },
          { label: "Knitwear", href: "/shop?category=Knitwear" },
          { label: "Tailoring", href: "/shop?category=Tailoring" },
        ],
      },
      {
        title: "Essentials",
        links: [
          { label: "Denim", href: "/shop?category=Denim" },
          { label: "Footwear", href: "/shop?category=Footwear" },
          { label: "Bags", href: "/shop?category=Bags" },
          { label: "Accessories", href: "/shop?category=Accessories" },
        ],
      },
      {
        title: "Collections",
        links: [
          { label: "New Arrivals", href: "/shop?tag=New" },
          { label: "Bestsellers", href: "/shop?tag=Bestseller" },
          { label: "Limited Edition", href: "/shop?tag=Limited" },
          { label: "The Sale", href: "/shop?tag=Sale" },
        ],
      },
    ],
    featured: {
      title: "The Noir Edit",
      subtitle: "A study in monochrome tailoring",
      href: "/shop?collection=noir-edit",
      seed: "mega-feature",
    },
  },
  {
    label: "Collections",
    href: "/shop",
    columns: [
      {
        title: "The Edits",
        links: [
          { label: "New Arrivals", href: "/shop?tag=New" },
          { label: "Bestsellers", href: "/shop?tag=Bestseller" },
          { label: "Limited Edition", href: "/shop?tag=Limited" },
          { label: "The Sale", href: "/shop?tag=Sale" },
        ],
      },
      {
        title: "By Category",
        links: [
          { label: "Outerwear", href: "/shop?category=Outerwear" },
          { label: "Knitwear", href: "/shop?category=Knitwear" },
          { label: "Denim", href: "/shop?category=Denim" },
          { label: "Footwear", href: "/shop?category=Footwear" },
        ],
      },
    ],
  },
  { label: "New Arrivals", href: "/shop?tag=New" },
  { label: "Lookbook", href: "/lookbook" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const FOOTER_LINKS: MegaColumn[] = [
  {
    title: "Shop",
    links: [
      { label: "New Arrivals", href: "/shop?tag=New" },
      { label: "Outerwear", href: "/shop?category=Outerwear" },
      { label: "Tailoring", href: "/shop?category=Tailoring" },
      { label: "Footwear", href: "/shop?category=Footwear" },
      { label: "The Sale", href: "/shop?tag=Sale" },
    ],
  },
  {
    title: "The House",
    links: [
      { label: "Our Story", href: "/about" },
      { label: "Lookbook", href: "/lookbook" },
      { label: "Sustainability", href: "/about#sustainability" },
      { label: "Careers", href: "/contact" },
      { label: "Press", href: "/contact" },
    ],
  },
  {
    title: "Client Care",
    links: [
      { label: "Contact", href: "/contact" },
      { label: "Shipping & Returns", href: "/faq" },
      { label: "Size Guide", href: "/faq" },
      { label: "FAQ", href: "/faq" },
      { label: "Track Order", href: "/contact" },
    ],
  },
];

export const SOCIALS: NavLink[] = [
  { label: "Instagram", href: "https://instagram.com" },
  { label: "Pinterest", href: "https://pinterest.com" },
  { label: "TikTok", href: "https://tiktok.com" },
  { label: "YouTube", href: "https://youtube.com" },
];
