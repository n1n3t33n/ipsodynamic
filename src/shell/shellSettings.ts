import { CHARACTER_IDS, type CharacterId } from "../modules/companion/mood";
import { BACKGROUND_IDS, CUSTOM_SHADER_EXAMPLE, type BackgroundId } from "./shader/shaders";
import { DOCK_EDGES, type DockEdge } from "../core/geometry";
import type { SettingsValues } from "../core/settings/types";
import type { GestureSettings } from "./gestures";
import type { PillSettings } from "./pill";
import { DEFAULT_TAB_ORDER, normalizeTabOrder, type TabSettings } from "./tabs";

/**
 * Typed view of the island's own settings (sections of `core::preferences::catalog`).
 * Rust already validates; this layer only guards the UI against a missing or odd value.
 */
export type Material = "graphite" | "ink" | "porcelain" | "glass" | "neon" | "silk";
export type Accent = "azure" | "mint" | "amber" | "coral" | "lilac" | "artwork" | "custom";
export type MotionLevel = "full" | "reduced" | "off";
/** A horizontal swipe on the island changes tab, or dismisses the island. */
export type SwipeAction = "tabs" | "dismiss";
export type MotionPreset = "spring" | "smooth" | "snappy" | "elastic" | "custom";
/** "capsule": floats below the screen edge, every corner rounded; "notch": hangs from the edge. */
export type IslandStyle = "capsule" | "notch";

export interface ShellSettings {
  appearance: {
    material: Material;
    glassTint: number;
    glassGlow: number;
    grain: number;
    shadow: boolean;
    highContrast: boolean;
    /** Closed island: no blurred cover reflection nor background motion. */
    gpuSaver: boolean;
    /** Animated WebGL background of the island. */
    background: BackgroundId;
    /** Opacity of that background, 5-80 %. */
    backgroundIntensity: number;
    customShader: string;
    /** Little character of the closed island; none = no companion. */
    companion: CompanionChoice;
    /** It stays at the left edge while an activity shows. */
    companionBeside: boolean;
    accent: Accent;
    customAccent: string;
    font: FontId;
    textScale: number;
  };
  island: {
    style: IslandStyle;
    /** "line": an empty closed island shrinks to a thin line. */
    idleStyle: "pill" | "line";
    topGap: number;
    idleWidth: number;
    activeWidth: number;
    pillHeight: number;
    hoverWidth: number;
    hoverHeight: number;
    showIdleName: boolean;
    expandedWidth: number;
    openRadius: number;
  };
  position: { edge: DockEdge; horizontalOffset: number };
  compact: PillSettings;
  tabs: TabSettings;
  motion: { level: MotionLevel; preset: MotionPreset; speed: number; springDuration: number; bounce: number; contentBlur: boolean; stagger: number };
  behavior: {
    openOnHover: boolean;
    settingsButton: boolean;
    autoCollapse: boolean;
    collapseDelay: number;
    escapeCloses: boolean;
    hudPopups: boolean;
    doNotDisturb: boolean;
    /** A code agent that finishes pops out in the closed island for a moment. */
    agentPopup: boolean;
    swipeAction: SwipeAction;
  } & GestureSettings;
}

/** Same defaults as the Rust catalogue; used until the saved values arrive. */
export const DEFAULT_SHELL_SETTINGS: ShellSettings = {
  appearance: {
    material: "graphite",
    glassTint: 90,
    glassGlow: 34,
    grain: 7,
    shadow: true,
    highContrast: false,
    gpuSaver: false,
    background: "none",
    backgroundIntensity: 35,
    customShader: CUSTOM_SHADER_EXAMPLE,
    companion: "none",
    companionBeside: true,
    accent: "azure",
    customAccent: "#4ba3ff",
    font: "inter",
    textScale: 100,
  },
  island: {
    style: "capsule",
    idleStyle: "pill",
    topGap: 8,
    idleWidth: 196,
    activeWidth: 300,
    pillHeight: 34,
    hoverWidth: 360,
    hoverHeight: 62,
    showIdleName: true,
    expandedWidth: 480,
    openRadius: 30,
  },
  position: { edge: "top", horizontalOffset: 0 },
  compact: {
    showTime: true,
    showMedia: true,
    showVisualizer: true,
    showNotifications: true,
    showSystem: true,
    showTimers: true,
    showAgents: true,
    showPrivacy: true,
  },
  tabs: {
    enabled: true,
    defaultTab: "last",
    mediaSlot: "replace",
    labels: "active",
    position: "top",
    arrows: true,
    wrap: true,
    wheelSwitch: true,
    showSystem: true,
    showDrop: true,
    showTimers: true,
    showNotes: true,
    showApps: true,
    showAssistants: true,
    showAgents: true,
    showInbox: true,
    order: [...DEFAULT_TAB_ORDER],
  },
  motion: { level: "full", preset: "spring", speed: 1, springDuration: 0.42, bounce: 0.18, contentBlur: true, stagger: 0.04 },
  behavior: {
    openOnHover: false,
    settingsButton: true,
    clickAction: "open",
    middleClick: "playPause",
    pillWheel: "volume",
    autoCollapse: true,
    collapseDelay: 1.5,
    escapeCloses: true,
    hudPopups: true,
    doNotDisturb: false,
    agentPopup: true,
    swipeAction: "tabs",
  },
};

type SectionOf<K extends keyof ShellSettings> = ShellSettings[K];

/** Reads one section, keeping a default wherever the value has the wrong type. */
function readSection<K extends keyof ShellSettings>(values: SettingsValues, id: K): SectionOf<K> {
  const defaults = DEFAULT_SHELL_SETTINGS[id];
  const raw = values[id] ?? {};
  const entries = Object.entries(defaults).map(([key, fallback]) => {
    const value = raw[key];
    const sameType = typeof value === typeof fallback && (typeof value !== "number" || Number.isFinite(value));
    return [key, sameType ? value : fallback];
  });
  return Object.fromEntries(entries) as SectionOf<K>;
}

const MATERIALS: readonly Material[] = ["graphite", "ink", "porcelain", "glass", "neon", "silk"];
const ACCENTS: readonly Accent[] = ["azure", "mint", "amber", "coral", "lilac", "artwork", "custom"];
const LEVELS: readonly MotionLevel[] = ["full", "reduced", "off"];
const PRESETS: readonly MotionPreset[] = ["spring", "smooth", "snappy", "elastic", "custom"];
const DEFAULT_TABS: readonly TabSettings["defaultTab"][] = ["last", "first", "auto"];
const MEDIA_SLOTS: readonly TabSettings["mediaSlot"][] = ["replace", "separate"];
const LABELS: readonly TabSettings["labels"][] = ["icons", "active", "all"];
const POSITIONS: readonly TabSettings["position"][] = ["top", "bottom"];
const CLICK_ACTIONS: readonly GestureSettings["clickAction"][] = ["open", "playPause"];
const MIDDLE_CLICKS: readonly GestureSettings["middleClick"][] = ["playPause", "open", "none"];
const PILL_WHEELS: readonly GestureSettings["pillWheel"][] = ["volume", "none"];
const HEX = /^#[0-9a-f]{6}$/i;

const oneOf = <T extends string>(list: readonly T[], value: string, fallback: T): T =>
  list.includes(value as T) ? (value as T) : fallback;

export function readShellSettings(values: SettingsValues): ShellSettings {
  const appearance = readSection(values, "appearance");
  const motion = readSection(values, "motion");
  const tabs = readSection(values, "tabs");
  const island = readSection(values, "island");
  const position = readSection(values, "position");
  const behavior = readSection(values, "behavior");
  const d = DEFAULT_SHELL_SETTINGS;
  return {
    appearance: {
      ...appearance,
      material: oneOf(MATERIALS, appearance.material, d.appearance.material),
      accent: oneOf(ACCENTS, appearance.accent, d.appearance.accent),
      customAccent: HEX.test(appearance.customAccent) ? appearance.customAccent : d.appearance.customAccent,
      font: oneOf(FONT_IDS, appearance.font, d.appearance.font),
      background: oneOf(BACKGROUND_IDS, appearance.background, d.appearance.background),
      companion: oneOf(COMPANION_CHOICES, appearance.companion, d.appearance.companion),
    },
    island: { ...island, style: island.style === "notch" ? "notch" : "capsule", idleStyle: island.idleStyle === "line" ? "line" : "pill" },
    position: { ...position, edge: oneOf(DOCK_EDGES, position.edge, d.position.edge) },
    compact: readSection(values, "compact"),
    tabs: {
      ...tabs,
      defaultTab: oneOf(DEFAULT_TABS, tabs.defaultTab, d.tabs.defaultTab),
      mediaSlot: oneOf(MEDIA_SLOTS, tabs.mediaSlot, d.tabs.mediaSlot),
      order: normalizeTabOrder(tabs.order),
      labels: oneOf(LABELS, tabs.labels, d.tabs.labels),
      position: oneOf(POSITIONS, tabs.position, d.tabs.position),
    },
    motion: { ...motion, level: oneOf(LEVELS, motion.level, d.motion.level), preset: oneOf(PRESETS, motion.preset, d.motion.preset) },
    behavior: {
      ...behavior,
      clickAction: oneOf(CLICK_ACTIONS, behavior.clickAction, d.behavior.clickAction),
      middleClick: oneOf(MIDDLE_CLICKS, behavior.middleClick, d.behavior.middleClick),
      pillWheel: oneOf(PILL_WHEELS, behavior.pillWheel, d.behavior.pillWheel),
      swipeAction: behavior.swipeAction === "dismiss" ? "dismiss" : "tabs",
    },
  };
}

/** The motion actually used: the Windows "reduce motion" preference caps "full" at "reduced". */
export function effectiveMotion(level: MotionLevel, systemReduced: boolean): MotionLevel {
  return level === "full" && systemReduced ? "reduced" : level;
}

/** Typefaces of the « Police » setting; Inter is the theme default (no override). */
const FONT_STACKS = {
  inter: null,
  system: '"Segoe UI Variable", "Segoe UI", system-ui, sans-serif',
  orbitron: '"Orbitron", "Inter Variable", sans-serif',
  audiowide: '"Audiowide", "Inter Variable", sans-serif',
  spaceMono: '"Space Mono", ui-monospace, monospace',
  spaceGrotesk: '"Space Grotesk", "Inter Variable", sans-serif',
  rajdhani: '"Rajdhani", "Inter Variable", sans-serif',
  dotMatrix: '"Doto", ui-monospace, monospace',
  retro: '"Rubik 80s Fade", "Inter Variable", sans-serif',
  segments: '"DSEG7 Classic", "Inter Variable", sans-serif',
} as const;
export type FontId = keyof typeof FONT_STACKS;
const FONT_IDS = Object.keys(FONT_STACKS) as FontId[];

/** Root attributes and CSS variables that theme.css reads. */
export type CompanionChoice = "none" | CharacterId;
const COMPANION_CHOICES: readonly CompanionChoice[] = ["none", ...CHARACTER_IDS];

export function themeAttributes(s: ShellSettings["appearance"], motion: MotionLevel) {
  const data: Record<string, string> = {
    theme: s.material,
    accent: s.accent,
    motion,
    shadow: s.shadow ? "on" : "off",
    contrast: s.highContrast ? "high" : "normal",
    gpu: s.gpuSaver ? "saver" : "normal",
  };
  const vars: Record<string, string> = {
    "--glass-tint": String(s.glassTint / 100),
    "--glass-glow": String(s.glassGlow / 100),
    "--glass-grain": String(s.grain / 100),
    "--custom-accent": s.customAccent,
    "--text-scale": String(s.textScale / 100),
  };
  const stack = FONT_STACKS[s.font];
  if (stack) vars["--font-ui"] = stack;
  return { data, vars };
}

/** Applies the attributes to an element (the document root, in practice). */
export function applyTheme(root: HTMLElement, attributes: ReturnType<typeof themeAttributes>): void {
  Object.entries(attributes.data).forEach(([key, value]) => (root.dataset[key] = value));
  root.style.removeProperty("--font-ui");
  Object.entries(attributes.vars).forEach(([name, value]) => root.style.setProperty(name, value));
}
