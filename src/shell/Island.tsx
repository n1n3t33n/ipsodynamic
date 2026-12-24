import type { Ref } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { IslandMode } from "../core/types";
import { badgeContent, expandedHeight, type IslandContent } from "./contents";
import { islandShape, type IslandGeometry } from "./islandShape";
import { morphTransition, panelVariants, swapVariants, type MotionPrefs } from "./motion";
import "./island.css";

interface IslandProps {
  islandRef: Ref<HTMLDivElement>;
  mode: IslandMode;
  onClick: () => void;
  /** Module contents, already ordered by priority. */
  contents: IslandContent[];
  geometry: IslandGeometry;
  motionPrefs: MotionPrefs;
}

const IDLE_LABEL = "ipsodynamic";

/** Display only: shape and material of the island; modules provide the content. */
export function Island({ islandRef, mode, onClick, contents, geometry, motionPrefs }: IslandProps) {
  const top = badgeContent(contents);
  const shape = islandShape(mode, Boolean(top), expandedHeight(contents), geometry);
  const expanded = mode === "expanded";
  const swap = swapVariants(motionPrefs);
  const panel = panelVariants(motionPrefs);
  // The idle pill stays empty: calm at rest; its name only shows while hovered (if wanted).
  const idleLabel = mode === "hover" && geometry.showIdleName ? "idle" : null;
  const labelKey = expanded ? null : top ? top.id : idleLabel;

  return (
    <motion.div
      ref={islandRef}
      className={`island island--${mode}`}
      data-mode={mode}
      initial={false}
      // The island hangs from the top edge: only the bottom corners are rounded.
      animate={{ width: shape.width, height: shape.height, borderBottomLeftRadius: shape.radius, borderBottomRightRadius: shape.radius }}
      transition={morphTransition(motionPrefs)}
      onClick={onClick}
    >
      <span className="island__backdrop" aria-hidden />
      <span className="island__sheen" aria-hidden />

      <AnimatePresence mode="popLayout" initial={false}>
        {labelKey && (
          <motion.span key={labelKey} className="island__label" variants={swap} initial="initial" animate="animate" exit="exit">
            {top ? top.badge : <span className="island__idle">{IDLE_LABEL}</span>}
          </motion.span>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div key="panel" className="island__panel" initial="hidden" animate="shown" exit="leaving">
            {contents.length > 0 ? (
              contents.map((c, index) => (
                <motion.section key={c.id} className="island__section" style={{ height: c.panelHeight }} variants={panel} custom={index}>
                  {c.panel}
                </motion.section>
              ))
            ) : (
              <motion.div className="island__empty" variants={panel} custom={0}>
                <p className="island__title">{IDLE_LABEL}</p>
                <p className="island__hint">Rien en cours. Activez des modules depuis l'icône de la barre des tâches.</p>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
