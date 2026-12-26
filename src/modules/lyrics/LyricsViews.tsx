import type { MouseEvent } from "react";
import { Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ICON_SM, ICON_STROKE } from "../../shell/icons";
import type { MediaState } from "../media/types";
import { lyricWindow, type LineRole, type LyricsView, type WindowLine } from "./lyrics";
import type { LyricLine, LyricsSettings } from "./types";
import { useLyricIndex } from "./useLyricIndex";
import "./lyrics.css";

/** Short and settled: a line change must read as a step, not a scroll. */
const LINE_TRANSITION = { type: "spring", visualDuration: 0.28, bounce: 0 } as const;
const ROLES_THREE: readonly LineRole[] = ["previous", "current", "next"];
const ROLES_ONE: readonly LineRole[] = ["current"];

interface PanelProps {
  view: LyricsView;
  state: MediaState;
  settings: LyricsSettings;
  onSearch: () => void;
}

/** Display only (plus the line clock): lyrics below the player on the media page. */
export function LyricsPanel({ view, state, settings, onSearch }: PanelProps) {
  switch (view.kind) {
    case "synced":
      return <SyncedLyrics lines={view.lines} state={state} settings={settings} />;
    case "plain":
      return (
        <div className="lyrics lyrics--plain" tabIndex={0} aria-label="Paroles">
          {view.lines.map((line, i) => (line ? <p key={i}>{line}</p> : <br key={i} />))}
        </div>
      );
    case "note":
      return (
        <div className="lyrics lyrics--note">
          <span>{view.text}</span>
          {view.search && <SearchButton onSearch={onSearch} />}
        </div>
      );
  }
}

function SearchButton({ onSearch }: { onSearch: () => void }) {
  const click = (event: MouseEvent) => {
    event.stopPropagation(); // a click on the button must not collapse the island
    onSearch();
  };
  return (
    <button type="button" className="lyrics__search" onClick={click}>
      <Search size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
      Chercher sur Genius
    </button>
  );
}

function SyncedLyrics({ lines, state, settings }: { lines: LyricLine[]; state: MediaState; settings: LyricsSettings }) {
  const index = useLyricIndex(lines, state, settings.offsetMs);
  const shown = lyricWindow(lines, index, settings.lines);
  const roles = settings.lines === "one" ? ROLES_ONE : ROLES_THREE;
  return (
    <div className={`lyrics lyrics--synced lyrics--${settings.lines}`} aria-live="off">
      {roles.map((role) => (
        <LineSlot key={role} role={role} line={shown.find((l) => l.role === role)} />
      ))}
    </div>
  );
}

/** One row; the text inside changes with a short rise and fade. */
function LineSlot({ role, line }: { role: LineRole; line: WindowLine | undefined }) {
  return (
    <div className={`lyrics__row lyrics__row--${role}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        {line && (
          <motion.p
            key={line.key}
            className="lyrics__line"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={LINE_TRANSITION}
          >
            {line.text ?? (role === "current" ? <span className="lyrics__gap" aria-label="Instrumental">• • •</span> : null)}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
