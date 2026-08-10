import { describe, expect, it } from "vitest";
import { follow } from "./analyser";
import { formatTime, seekValueText, spokenTime, volumeValueText } from "./format";
import { buildRamp, parseHex, RAMP_SIZE } from "./palette";

describe("format", () => {
  it("renders a typographic clock", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(84)).toBe("1:24");
    expect(formatTime(605)).toBe("10:05");
    expect(formatTime(3725)).toBe("1:02:05");
  });

  it("never renders NaN when duration is unknown", () => {
    expect(formatTime(NaN)).toBe("0:00");
    expect(formatTime(Infinity)).toBe("0:00");
    expect(formatTime(-4)).toBe("0:00");
  });

  it("speaks a time rather than reading punctuation", () => {
    expect(spokenTime(84)).toBe("1 minute 24 seconds");
    expect(spokenTime(60)).toBe("1 minute");
    expect(spokenTime(1)).toBe("1 second");
    expect(spokenTime(0)).toBe("0 seconds");
  });

  it("builds the seek rail value text", () => {
    expect(seekValueText(84, 220)).toBe("1 minute 24 seconds of 3 minutes 40 seconds");
    // An unknown duration must still announce a position.
    expect(seekValueText(84, 0)).toBe("1 minute 24 seconds");
  });

  it("announces mute as a state, not a number", () => {
    expect(volumeValueText(0.6, false)).toBe("Volume 60 percent");
    expect(volumeValueText(0.6, true)).toBe("Muted");
    expect(volumeValueText(0, false)).toBe("Muted");
  });
});

describe("envelope follower", () => {
  it("rises on attack and falls on release", () => {
    const up = follow(0, 1, 100, 600, 16);
    const down = follow(1, 0, 100, 600, 16);
    expect(up).toBeGreaterThan(0);
    expect(up).toBeLessThan(1);
    // Falling must be markedly slower than rising — that asymmetry is what
    // makes the field breathe instead of twitch.
    expect(1 - down).toBeLessThan(up);
  });

  it("is frame-rate independent", () => {
    // One 32ms step must land where two 16ms steps land.
    const oneBig = follow(0, 1, 100, 600, 32);
    const twoSmall = follow(follow(0, 1, 100, 600, 16), 1, 100, 600, 16);
    expect(oneBig).toBeCloseTo(twoSmall, 10);
  });

  it("converges toward the target without overshooting", () => {
    let v = 0;
    for (let i = 0; i < 400; i++) v = follow(v, 0.7, 100, 600, 16);
    expect(v).toBeCloseTo(0.7, 4);
    expect(v).toBeLessThanOrEqual(0.7);
  });

  it("survives a stalled frame without jumping past the target", () => {
    const v = follow(0, 1, 100, 600, 5000);
    expect(v).toBeLessThanOrEqual(1);
    expect(v).toBeGreaterThan(0.99);
  });
});

describe("palette", () => {
  it("parses the hex forms the theme actually uses", () => {
    expect(parseHex("#C9A265")).toEqual([201, 162, 101]);
    expect(parseHex("  #fff ")).toEqual([255, 255, 255]);
    expect(parseHex("C9A265")).toEqual([201, 162, 101]);
  });

  it("rejects anything it cannot read, rather than guessing", () => {
    expect(parseHex("rgb(1,2,3)")).toBeNull();
    expect(parseHex("oklch(0.7 0.1 80)")).toBeNull();
    expect(parseHex("")).toBeNull();
    expect(parseHex("#12345")).toBeNull();
  });

  it("builds a full-width ramp from the house defaults with no DOM", () => {
    const ramp = buildRamp(null);
    expect(ramp).toHaveLength(RAMP_SIZE * 3);
  });

  it("runs dark to light, and keeps the bright band in the top quarter", () => {
    const ramp = buildRamp(null);
    const lum = (i: number) =>
      0.2126 * ramp[i * 3] + 0.7152 * ramp[i * 3 + 1] + 0.0722 * ramp[i * 3 + 2];

    expect(lum(0)).toBeLessThan(lum(RAMP_SIZE - 1));
    // The midpoint must still be a deep bronze, not a highlight: this is the
    // constraint that keeps the field reading as silk rather than as lava.
    expect(lum(128)).toBeLessThan(lum(RAMP_SIZE - 1) * 0.55);
    // And the top of the ramp must genuinely be bright.
    expect(lum(RAMP_SIZE - 1)).toBeGreaterThan(200);
  });

  it("rises without ever folding back on itself", () => {
    const ramp = buildRamp(null);
    const lum = (i: number) =>
      0.2126 * ramp[i * 3] + 0.7152 * ramp[i * 3 + 1] + 0.0722 * ramp[i * 3 + 2];

    /* Not strictly monotonic, and it should not be. Between nude beige and
       champagne the ramp passes through gold-soft, which is more SATURATED and
       therefore slightly darker — real gold has exactly this warm shoulder just
       below its specular. The dip is what makes the crest read as metal rather
       than as white paint.

       What must never happen is a dip deep enough to read as a shadow sitting
       inside a highlight, so the tolerance is bounded rather than zero. */
    let worst = 0;
    for (let i = 1; i < RAMP_SIZE; i++) worst = Math.max(worst, lum(i - 1) - lum(i));
    expect(worst).toBeLessThan(12);

    // And across any quarter of the ramp the trend must still be upward.
    const q = Math.floor(RAMP_SIZE / 4);
    for (let i = 0; i < 3; i++) expect(lum((i + 1) * q)).toBeGreaterThan(lum(i * q));
  });
});
