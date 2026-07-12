import { describe, expect, it } from "vitest";
import { cn, formatPrice, formatTime, img, slugify } from "./utils";

/**
 * First tests in the project. These cover the pure utilities the storefront
 * already depends on, and they pin down two behaviours that will change when
 * the catalogue moves to BDT (Phase 1) — so the migration cannot silently
 * alter how money is rendered.
 */

describe("formatPrice", () => {
  it("renders BDT with the taka symbol and no fractional digits", () => {
    // The default currency is now BDT: the storefront sells Bangladesh-only.
    expect(formatPrice(10700)).toBe("৳10,700");
    expect(formatPrice(1900)).toBe("৳1,900");
  });

  it("prepends ৳ by hand, because Intl will not", () => {
    // Intl.NumberFormat(locale, { style: "currency", currency: "BDT" }) emits
    // "BDT 10,700" in every English locale — never "৳10,700". (bn-BD does emit
    // ৳, but in Bengali numerals: "১০,৭০০৳".) Neither is right for this brand,
    // so the symbol is placed manually. An earlier version of this test file
    // predicted exactly this, and it was correct.
    const intl = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "BDT",
      maximumFractionDigits: 0,
    }).format(10700);

    // Note: Intl separates the code from the number with a NON-BREAKING space
    // (U+00A0), not U+0020 — so `toBe("BDT 10,700")` typed with a normal space
    // fails against a string that looks identical in a diff. Assert the
    // properties that actually matter rather than the exact bytes.
    expect(intl).toContain("BDT");
    expect(intl).not.toContain("৳");

    expect(formatPrice(10700)).toContain("৳");
    expect(formatPrice(10700)).not.toContain("BDT");
  });

  it("rounds rather than truncates", () => {
    expect(formatPrice(890.6)).toBe("৳891");
  });

  it("still honours an explicit non-BDT currency", () => {
    expect(formatPrice(890, "USD")).toBe("$890");
  });

  it("handles zero and negatives without throwing", () => {
    expect(formatPrice(0)).toBe("৳0");
    expect(formatPrice(-50)).toContain("50");
  });
});

describe("slugify", () => {
  it("produces url-safe slugs matching the product catalogue", () => {
    expect(slugify("Aria Wool Wrap Coat")).toBe("aria-wool-wrap-coat");
  });

  it("transliterates accents instead of eating the letter", () => {
    // Regression. This previously produced "tienne-relaxed-blazer": lowercasing
    // left the `é` intact, it then failed the [^a-z0-9] filter and was replaced
    // by a hyphen, silently mangling the word and the product URL. An earlier
    // version of this test asserted the broken output, which pinned the bug in
    // place — a test can only protect behaviour it actually describes.
    expect(slugify("Étienne Relaxed Blazer")).toBe("etienne-relaxed-blazer");
    expect(slugify("Café Crème")).toBe("cafe-creme");
  });

  it("collapses runs of separators and trims leading/trailing dashes", () => {
    expect(slugify("  The  Noir — Edit!  ")).toBe("the-noir-edit");
  });

  it("returns an empty string when nothing survives normalisation", () => {
    expect(slugify("!!!")).toBe("");
  });
});

describe("cn", () => {
  it("merges conflicting tailwind classes, last one winning", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  it("drops falsy values", () => {
    expect(cn("a", false && "b", undefined, null, "c")).toBe("a c");
  });
});

describe("img", () => {
  it("is deterministic for a seed, so SSR and client markup agree", () => {
    expect(img("hero-main", 900, 1200)).toBe(img("hero-main", 900, 1200));
  });

  it("varies by seed", () => {
    expect(img("a")).not.toBe(img("b"));
  });
});

describe("formatTime", () => {
  it("formats seconds as m:ss (used by the audio dock)", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(9)).toBe("0:09");
    expect(formatTime(75)).toBe("1:15");
    expect(formatTime(3599)).toBe("59:59");
  });

  it("does not throw on NaN, Infinity or negatives", () => {
    expect(formatTime(NaN)).toBe("0:00");
    expect(formatTime(Infinity)).toBe("0:00");
    expect(formatTime(-5)).toBe("0:00");
  });
});
