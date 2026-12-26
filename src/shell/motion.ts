import type { Transition, Variants } from "motion/react";
import type { MotionLevel, MotionPreset, ShellSettings } from "./shellSettings";

/** Motion choices, already resolved against the Windows preference. */
export interface MotionPrefs {
  level: MotionLevel;
  springDuration: number;
  bounce: number;
  contentBlur: boolean;
  stagger: number;
}

/** Ready-made springs; "custom" keeps the two sliders. */
const PRESET_SPRINGS: Record<Exclude<MotionPreset, "custom">, { springDuration: number; bounce: number }> = {
  spring: { springDuration: 0.42, bounce: 0.18 },
  smooth: { springDuration: 0.5, bounce: 0 },
  snappy: { springDuration: 0.26, bounce: 0.04 },
  elastic: { springDuration: 0.56, bounce: 0.34 },
};

export function motionPrefs(settings: ShellSettings["motion"], level: MotionLevel): MotionPrefs {
  const { preset, ...rest } = settings;
  const { speed, ...others } = rest;
  const spring = preset === "custom" ? { springDuration: others.springDuration, bounce: others.bounce } : PRESET_SPRINGS[preset];
  const pace = speed > 0 ? speed : 1;
  return { ...others, ...spring, springDuration: spring.springDuration / pace, stagger: others.stagger / pace, level };
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const INSTANT: Transition = { duration: 0 };
/** Reduced motion: no spring, only a short settle so the change is not abrupt. */
const SETTLE: Transition = { duration: 0.12, ease: EASE_OUT };

/** The island's change of size and shape. Springs carry their velocity when interrupted. */
export function morphTransition(m: MotionPrefs): Transition {
  if (m.level === "off") return INSTANT;
  if (m.level === "reduced") return SETTLE;
  return { type: "spring", visualDuration: m.springDuration, bounce: m.bounce };
}

/** Content swapping inside the pill; exit faster than enter. */
export function swapVariants(m: MotionPrefs): Variants {
  if (m.level === "off") return { initial: { opacity: 1 }, animate: { opacity: 1 }, exit: { opacity: 0, transition: INSTANT } };
  if (m.level === "reduced") {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.12 } },
      exit: { opacity: 0, transition: { duration: 0.08 } },
    };
  }
  const blur = (px: number) => (m.contentBlur ? { filter: `blur(${px}px)` } : {});
  return {
    initial: { opacity: 0, scale: 0.96, ...blur(6) },
    animate: { opacity: 1, scale: 1, ...blur(0), transition: { duration: 0.22, ease: EASE_OUT } },
    exit: { opacity: 0, scale: 0.98, ...blur(4), transition: { duration: 0.14, ease: EASE_OUT } },
  };
}

/** Panels wait for the island to have grown most of the way, then appear in turn. */
const PANEL_DELAY_S = 0.1;

export function panelVariants(m: MotionPrefs): Variants {
  if (m.level === "off") return { hidden: { opacity: 1 }, shown: { opacity: 1 }, leaving: { opacity: 0, transition: INSTANT } };
  const full = m.level === "full";
  return {
    hidden: full ? { opacity: 0, y: -6, ...(m.contentBlur ? { filter: "blur(4px)" } : {}) } : { opacity: 0 },
    shown: (index: number) => ({
      opacity: 1,
      y: 0,
      filter: "blur(0px)",
      transition: { duration: full ? 0.24 : 0.12, ease: EASE_OUT, delay: full ? PANEL_DELAY_S + index * m.stagger : 0 },
    }),
    leaving: { opacity: 0, transition: { duration: 0.1 } },
  };
}

/** Distance a tab page travels when it slides in or out, in px. */
const TAB_SLIDE_PX = 28;

/**
 * Switching tabs: the new page slides in from the side of the chosen tab, the old one
 * leaves the other way. \`custom\` is the direction (+1 right, -1 left, 0 on opening).
 * Labels match panelVariants so the page's sections still appear in turn.
 */
export function tabPageVariants(m: MotionPrefs): Variants {
  if (m.level === "off") return { hidden: { opacity: 1 }, shown: { opacity: 1 }, leaving: { opacity: 0, transition: INSTANT } };
  if (m.level === "reduced") {
    return {
      hidden: { opacity: 0 },
      shown: { opacity: 1, transition: { duration: 0.12 } },
      leaving: { opacity: 0, transition: { duration: 0.08 } },
    };
  }
  return {
    hidden: (dir: number) => ({ opacity: 0, x: dir * TAB_SLIDE_PX }),
    shown: { opacity: 1, x: 0, transition: { type: "spring", visualDuration: Math.min(m.springDuration, 0.34), bounce: 0 } },
    leaving: (dir: number) => ({ opacity: 0, x: -dir * TAB_SLIDE_PX, transition: { duration: 0.14, ease: EASE_OUT } }),
  };
}
