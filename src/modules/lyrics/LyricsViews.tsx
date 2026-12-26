import { useMemo, useRef, type MouseEvent } from "react";
import { Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ICON_SM, ICON_STROKE } from "../../shell/icons";
import type { MediaState } from "../media/types";
import {
  LYRIC_ROW_PX,
  LYRICS_HEIGHT,
  lyricWindow,
  rowDistance,
  SCROLL_LEAD_MS,
  scrollOffset,
  scrollRows,
  type LineRole,
  type LyricsView,
  type WindowLine,
} from "./lyrics";
import type { LyricLine, LyricsSettings } from "./types";
import { useLyricIndex } from "./useLyricIndex";
import { usePlainFollow } from "./usePlainFollow";
import "./lyrics.css";

/** Cross-fade of a row: long enough to read as one gesture, settled (no bounce). */
const LINE_TRANSITION = { type: "spring", visualDuration: 0.42, bounce: 0 } as const;
/** The column glides like a list being scrolled by hand: a soft spring with a hint of settle. */
const SCROLL_TRANSITION = { type: "spring", visualDuration: 0.6, bounce: 0.12 } as const;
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
      return <PlainLyrics lines={view.lines} state={state} />;
    case "note":
      return (
        <div className="lyrics lyrics--note">
          <span>{view.text}</span>
          {view.search && <SearchButton onSearch={onSearch} />}
        </div>
      );
  }
}

/** Unsynced text: it follows the track by itself, no scrollbar. */
function PlainLyrics({ lines, state }: { lines: readonly string[]; state: MediaState }) {
  const box = useRef<HTMLDivElement>(null);
  usePlainFollow(box, state);
  return (
    <div ref={box} className="lyrics lyrics--plain" aria-label="Paroles">
      {lines.map((line, i) => (line ? <p key={i}>{line}</p> : <br key={i} />))}
    </div>
  );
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

interface SyncedProps {
  lines: LyricLine[];
  state: MediaState;
  settings: LyricsSettings;
}

function SyncedLyrics(props: SyncedProps) {
  return props.settings.motion === "scroll" ? <ScrollingLyrics {...props} /> : <FadingLyrics {...props} />;
}

/** Every line in one column that glides up; the sung line is full size, the others recede. */
function ScrollingLyrics({ lines, state, settings }: SyncedProps) {
  const index = useLyricIndex(lines, state, settings.offsetMs + SCROLL_LEAD_MS);
  const rows = useMemo(() => scrollRows(lines), [lines]);
  const rowPx = LYRIC_ROW_PX[settings.lines];
  const y = scrollOffset(index, rowPx, LYRICS_HEIGHT[settings.lines]);
  return (
    <div className={`lyrics lyrics--scroll lyrics--${settings.lines}`} aria-live="off">
      <motion.div className="lyrics-scroll__column" initial={false} animate={{ y }} transition={SCROLL_TRANSITION}>
        {rows.map((row) => {
          const distance = rowDistance(row.key, index);
          return (
            <p key={row.key} className={`lyrics-scroll__row lyrics-scroll__row--d${distance}`} style={{ height: rowPx }}>
              <span className="lyrics-scroll__text">
                {row.text ?? (distance === 0 ? <span className="lyrics__gap" aria-label="Instrumental">• • •</span> : null)}
              </span>
            </p>
          );
        })}
      </motion.div>
    </div>
  );
}

function FadingLyrics({ lines, state, settings }: SyncedProps) {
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
            initial={{ opacity: 0, y: 10, filter: "blur(3px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, filter: "blur(3px)" }}
            transition={LINE_TRANSITION}
          >
            {line.text ?? (role === "current" ? <span className="lyrics__gap" aria-label="Instrumental">• • •</span> : null)}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
