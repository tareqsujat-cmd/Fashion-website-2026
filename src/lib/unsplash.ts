/**
 * Curated pool of real fashion / editorial photographs from Unsplash.
 *
 * All images are served under the Unsplash License (free for commercial and
 * non-commercial use, no permission or attribution required). Each ID below was
 * verified to resolve before inclusion. Swap these for your own product
 * photography in production by editing this list.
 */
export const UNSPLASH_IDS = [
  "1551232864-3f0890e580d9",
  "1539109136881-3be0616acf4b",
  "1483985988355-763728e1935b",
  "1490481651871-ab68de25d43d",
  "1485462537746-965f33f7f6a7",
  "1525507119028-ed4c629a60a3",
  "1518049362265-d5b2a6467637",
  "1542295669297-4d352b042bca",
  "1517841905240-472988babdf9",
  "1469334031218-e382a71b716b",
  "1488161628813-04466f872be2",
  "1503342217505-b0a15ec3261c",
  "1539008835657-9e8e9680c956",
  "1551488831-00ddcb6c6bd3",
  "1495121605193-b116b5b9c5fe",
  "1556905055-8f358a7a47b2",
  "1581044777550-4cfa60707c03",
  "1594633312681-425c7b97ccd1",
  "1543163521-1bf539c55dd2",
  "1611312449408-fcece27cdbb7",
  "1549298916-b41d501d3772",
  "1560769629-975ec94e6a86",
  "1595950653106-6c9ebd614d3a",
  "1614252369475-531eba835eb1",
  "1584917865442-de89df76afd3",
  "1591047139829-d91aecb6caea",
  "1548036328-c9fa89d128fa",
  "1553062407-98eeb64c6a62",
  "1566150905458-1bf1fc113f0d",
  "1590874103328-eac38a683ce7",
  "1576566588028-4147f3842f27",
  "1605733513597-a8f8341084e6",
  "1607522370275-f14206abe5d3",
  "1620799140408-edc6dcb6d633",
  "1572804013309-59a88b7e92f1",
  "1551489186-cf8726f514f8",
  "1556306535-0f09a537f0a3",
  "1620916566398-39f1143ab7be",
  "1521334884684-d80222895322",
  "1434389677669-e08b4cac3105",
];

/** Stable string hash (djb2) → non-negative int. SSR/client agree. */
function hash(input: string): number {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = (h * 33) ^ input.charCodeAt(i);
  }
  return h >>> 0;
}

/**
 * Map an arbitrary seed to a deterministic Unsplash image URL, cropped to the
 * requested dimensions via the Unsplash CDN.
 */
export function unsplashFor(seed: string, w: number, h: number): string {
  const id = UNSPLASH_IDS[hash(seed) % UNSPLASH_IDS.length];
  return `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&q=80&auto=format&fit=crop&crop=entropy`;
}
