import { describe, expect, it } from "vitest";
import { cn, formatPrice, formatTime, img, slugify } from "./utils";

/**
 * First tests in the project. These cover the pure utilities the storefront
 * already depends on, and they pin down two behaviours that will change when
 * the catalogue moves to BDT (Phase 1) — so the migration cannot silently
 * alter how money is rendered.
 */

describe("formatPrice", () => {
  it("renders USD with no fractional digits (current storefront behaviour)", () => {
    expect(formatPrice(890)).toBe("$890");
    expect(formatPrice(1290)).toBe("$1,290");
  });

  it("rounds rather than truncates, because maximumFractionDigits is 0", () => {
    expect(formatPrice(890.6)).toBe("$891");
  });

  it("honours an explicit currency", () => {
    // Guards the Phase 1 BDT migration. The symbol Intl emits for BDT under the
    // en-US locale is the ISO code, not ৳ — worth knowing before we switch.
    expect(formatPrice(5000, "BDT")).toContain("5,000");
  });

  it("handles zero and negatives without throwing", () => {
    expect(formatPrice(0)).toBe("$0");
    expect(formatPrice(-50)).toContain("50");
  });
});

describe("formatTime", () => {
  it("formats seconds as m:ss with a zero-padded seconds field", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(9)).toBe("0:09");
    expect(formatTime(65)).toBe("1:05");
    expect(formatTime(3599)).toBe("59:59");
  });

  it("degrades safely on invalid input rather than rendering NaN", () => {
    expect(formatTime(Number.NaN)).toBe("0:00");
    expect(formatTime(Number.POSITIVE_INFINITY)).toBe("0:00");
    expect(formatTime(-1)).toBe("0:00");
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
