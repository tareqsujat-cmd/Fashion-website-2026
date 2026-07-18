/**
 * The house motion language — one place, so every animation on the site
 * shares the same physics and none of them argue.
 *
 * Philosophy: movement in a boutique is slow, deliberate and decelerating.
 * Things arrive; they do not bounce, spin or overshoot. One easing curve,
 * three tempos, and a standard stagger — that is the entire vocabulary.
 */

/** The only easing curve in the building (matches --ease-luxe in CSS). */
export const EASE_LUXE = [0.16, 1, 0.3, 1] as const;

/** Tempos. UI feedback is brisk; editorial movement is unhurried. */
export const DUR = {
  /** Hovers, presses, small feedback. */
  touch: 0.4,
  /** Content entering: reveals, drawers, dropdowns. */
  enter: 0.8,
  /** Cinematic: heroes, plates, page fades. */
  scene: 1.2,
} as const;

/** Standard stagger between sibling reveals (words, cards, list rows). */
export const STAGGER = 0.07;

/** Shared variants for motion/react — fade-rise, the house default. */
export const fadeRise = {
  hidden: { opacity: 0, y: 28 },
  visible: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: DUR.enter, delay, ease: EASE_LUXE },
  }),
};

/** Word-level reveal: rises out of a soft blur, one word after another. */
export const wordRise = {
  hidden: { opacity: 0, y: "0.5em", filter: "blur(6px)" },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: "0em",
    filter: "blur(0px)",
    transition: { duration: DUR.enter, delay: i * STAGGER, ease: EASE_LUXE },
  }),
};
