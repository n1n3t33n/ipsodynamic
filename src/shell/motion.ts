import type { Transition, Variants } from "motion/react";

/** Motion tokens (see DESIGN.md). Springs carry their velocity when interrupted. */
export const MORPH_SPRING: Transition = { type: "spring", visualDuration: 0.42, bounce: 0.18 };
/** Reduced motion: no spring, only a short settle so the change is not abrupt. */
const MORPH_REDUCED: Transition = { duration: 0.12, ease: [0.23, 1, 0.32, 1] };

export function morphTransition(reduced: boolean): Transition {
  return reduced ? MORPH_REDUCED : MORPH_SPRING;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/** Content swapping inside the pill: blur + slight scale, exit faster than enter. */
export function swapVariants(reduced: boolean): Variants {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.12 } },
      exit: { opacity: 0, transition: { duration: 0.08 } },
    };
  }
  return {
    initial: { opacity: 0, scale: 0.96, filter: "blur(6px)" },
    animate: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { duration: 0.22, ease: EASE_OUT } },
    exit: { opacity: 0, scale: 0.98, filter: "blur(4px)", transition: { duration: 0.14, ease: EASE_OUT } },
  };
}

/** Panels of the open island appear one after another, 40 ms apart. */
export const PANEL_STAGGER_S = 0.04;
/** Panels wait for the island to have grown most of the way. */
const PANEL_DELAY_S = 0.1;

export function panelVariants(reduced: boolean): Variants {
  return {
    hidden: reduced ? { opacity: 0 } : { opacity: 0, y: -6, filter: "blur(4px)" },
    shown: (index: number) => ({
      opacity: 1,
      y: 0,
      filter: "blur(0px)",
      transition: { duration: 0.24, ease: EASE_OUT, delay: reduced ? 0 : PANEL_DELAY_S + index * PANEL_STAGGER_S },
    }),
    leaving: { opacity: 0, transition: { duration: 0.1 } },
  };
}
