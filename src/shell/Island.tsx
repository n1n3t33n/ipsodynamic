import type { CSSProperties, ReactNode, Ref } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { IslandMode } from "../core/types";
import { expandedHeight, type IslandContent } from "./contents";
import { widensPill } from "./pill";
import { isSideEdge, type DockEdge } from "../core/geometry";
import { cornerRadii, islandGap, islandShape, type IslandGeometry } from "./islandShape";
import { morphTransition, panelVariants, swapVariants, tabPageVariants, type MotionPrefs } from "./motion";
import { EmptyPage } from "./EmptyPage";
import { TabBar, tabPanelId } from "./TabBar";
import { pageContents, TAB_BAR_PX, type TabSettings } from "./tabs";
import type { TabsController } from "./useTabs";
import type { PillHandlers } from "./usePillGestures";
import { useSectionHeights } from "./useSectionHeights";
import "./island.css";

/** Blurred cover behind the open island (set by the media module). */
export interface CoverBackdrop {
  /** 0-1. */
  opacity: number;
  /** 1 = the cover's own colours. */
  saturation: number;
}

/** The cover fades in after the island has started to open, and out quickly. */
const COVER_IN = { duration: 0.6, ease: [0.23, 1, 0.32, 1] } as const;
const COVER_OUT = { duration: 0.2, ease: "easeOut" } as const;

interface IslandProps {
  islandRef: Ref<HTMLDivElement>;
  mode: IslandMode;
  /** Mouse gestures (click, double-click, middle click, wheel), already mapped to actions. */
  gestures: PillHandlers;
  /** Module contents, already ordered by priority. */
  contents: IslandContent[];
  /** What the closed island shows (already filtered by the "Île au repos" settings). */
  pill: IslandContent | undefined;
  /** Contents with a mark for the closed island's edge (already filtered). */
  indicators: IslandContent[];
  geometry: IslandGeometry;
  /** Screen edge the island hangs from: it grows away from it. */
  edge: DockEdge;
  motionPrefs: MotionPrefs;
  tabs: TabsController;
  tabSettings: TabSettings;
  /** Given = the bar shows a gear that opens the settings window. */
  onOpenSettings?: () => void;
  /** Given = the cover tints the open island. */
  cover: CoverBackdrop | null;
  /** Animated background drawn behind the content (WebGL), if any. */
  background?: ReactNode;
  /** The companion, shown when the closed island has nothing else to show. */
  companion?: ReactNode;
  /** Its small version, at the left edge beside an activity; omitted = it hides then. */
  companionEdge?: ReactNode;
}

const IDLE_LABEL = "ipsodynamic";

/** Where the island sits in its window, for each screen edge (gap = space to the edge). */
const PLACEMENT: Record<DockEdge, (gap: number) => CSSProperties> = {
  top: (gap) => ({ marginTop: gap }),
  bottom: (gap) => ({ marginBottom: gap, alignSelf: "flex-end" }),
  left: (gap) => ({ marginLeft: gap, marginRight: "auto", alignSelf: "center" }),
  right: (gap) => ({ marginRight: gap, marginLeft: "auto", alignSelf: "center" }),
};

/** Display only: shape and material of the island; modules provide the content. */
export function Island(props: IslandProps) {
  const { islandRef, mode, gestures, contents, pill: top, indicators, geometry, edge, motionPrefs, tabs, tabSettings, onOpenSettings, cover, background, companion, companionEdge } = props;
  const shown = pageContents(contents, tabs.current, tabSettings);
  const barShown = tabs.showBar || onOpenSettings !== undefined;
  const sections = useSectionHeights();
  const shape = islandShape(mode, widensPill(top), expandedHeight(shown, barShown ? TAB_BAR_PX : 0, sections.heights), geometry, !top && indicators.length === 0 && !companion, isSideEdge(edge));
  const expanded = mode === "expanded";
  const swap = swapVariants(motionPrefs);
  const panel = panelVariants(motionPrefs);
  const page = tabPageVariants(motionPrefs);
  // The idle pill stays empty: calm at rest; its name only shows while hovered (if wanted).
  const idleLabel = mode === "hover" && geometry.showIdleName ? "idle" : null;
  const labelKey = expanded ? null : top ? top.id : companion ? "companion" : idleLabel;
  const besideActivity = !expanded && top !== undefined && companionEdge !== undefined;
  const barAtBottom = tabSettings.position === "bottom";
  const corners = cornerRadii(shape, geometry, edge);
  const gap = islandGap(geometry);
  // The island sits against its edge of the window and grows away from it.
  const placement = PLACEMENT[edge](gap);

  return (
    <motion.div
      ref={islandRef}
      className={`island island--${mode}${besideActivity ? " island--with-companion" : ""}`}
      data-mode={mode}
      data-edge={edge}
      initial={false}
      style={placement}
      // A capsule rounds all four corners; a notch meets its screen edge with square corners.
      animate={{
        width: shape.width,
        height: shape.height,
        borderTopLeftRadius: corners.topLeft,
        borderTopRightRadius: corners.topRight,
        borderBottomLeftRadius: corners.bottomLeft,
        borderBottomRightRadius: corners.bottomRight,
      }}
      transition={morphTransition(motionPrefs)}
      {...gestures}
    >
      <span className="island__backdrop" aria-hidden />
      {background}
      <AnimatePresence initial={false}>
        {expanded && cover && (
          <motion.span
            key="cover"
            className="island__cover"
            aria-hidden
            style={{ "--cover-saturation": cover.saturation } as CSSProperties}
            initial={{ opacity: 0 }}
            animate={{ opacity: cover.opacity, transition: COVER_IN }}
            exit={{ opacity: 0, transition: COVER_OUT }}
          />
        )}
      </AnimatePresence>
      <span className="island__sheen" aria-hidden />

      <AnimatePresence mode="popLayout" initial={false}>
        {labelKey && (
          <motion.span key={labelKey} className="island__label" variants={swap} initial="initial" animate="animate" exit="exit">
            {top ? top.badge : (companion ?? <span className="island__idle">{IDLE_LABEL}</span>)}
          </motion.span>
        )}
      </AnimatePresence>

      {besideActivity && <span className="island__companion-edge">{companionEdge}</span>}

      {!expanded && indicators.length > 0 && (
        <span className="island__indicators">
          {indicators.map((c) => (
            <span key={c.id} className="island__indicator">
              {c.indicator}
            </span>
          ))}
        </span>
      )}

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="panel"
            className={`island__panel${barAtBottom ? " island__panel--bar-bottom" : ""}`}
            initial="hidden"
            animate="shown"
            exit="leaving"
          >
            {barShown && (
              <motion.div className="island__tabs" variants={panel} custom={0}>
                <TabBar
                  tabs={tabs.available}
                  current={tabs.current}
                  counts={tabs.counts}
                  labels={tabSettings.labels}
                  arrows={tabSettings.arrows}
                  inbox={tabs.inbox}
                  inboxAlert={tabs.inboxAlert}
                  onSelect={tabs.select}
                  onStep={tabs.step}
                  onToggleInbox={tabs.toggleInbox}
                  onWheel={tabs.onBarWheel}
                  onOpenSettings={onOpenSettings}
                  instant={motionPrefs.level !== "full"}
                />
              </motion.div>
            )}
            <div className="island__pages" onWheel={tabs.onPanelWheel}>
              <AnimatePresence mode="popLayout" custom={tabs.slide}>
                <motion.div
                  key={tabs.current}
                  id={tabPanelId(tabs.current)}
                  role={!tabs.showBar ? undefined : tabs.current === "notifications" ? "region" : "tabpanel"}
                  aria-label={tabs.current === "notifications" ? "Notifications" : undefined}
                  className="island__page"
                  variants={page}
                  custom={tabs.slide}
                  initial="hidden"
                  animate="shown"
                  exit="leaving"
                >
                  {shown.length > 0 ? (
                    shown.map((c, index) => (
                      <motion.section key={c.id} ref={sections.measure(c.id)} className="island__section" style={{ minHeight: c.panelHeight }} variants={panel} custom={index}>
                        {c.panel}
                      </motion.section>
                    ))
                  ) : (
                    <motion.div className="island__empty" variants={panel} custom={0}>
                      {!tabSettings.enabled && <p className="island__title">{IDLE_LABEL}</p>}
                      <EmptyPage page={tabs.current} single={!tabSettings.enabled} />
                    </motion.div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
