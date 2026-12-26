import type { KeyboardEvent, MouseEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Eraser, StickyNote, Undo2 } from "lucide-react";
import { ICON_SM, ICON_STROKE } from "../../shell/icons";
import { counterText, MAX_NOTE_CHARS, statusText } from "./note";
import type { NoteSettings } from "./settings";
import type { NoteController } from "./useNote";
import "./notes.css";

const FADE = { duration: 0.18, ease: [0.23, 1, 0.32, 1] } as const;
const iconProps = { size: ICON_SM, strokeWidth: ICON_STROKE, "aria-hidden": true } as const;

const stop = (event: MouseEvent) => event.stopPropagation(); // clicks must not close the island
// Typing must not reach the island's own keys (tab switching, closing...).
const keepKeys = (event: KeyboardEvent) => event.stopPropagation();

/** The "Note" page: one text area, saved by itself. */
export function NotePanel({ note, settings }: { note: NoteController; settings: NoteSettings }) {
  const status = statusText(note.status);
  const counter = counterText(note.text);
  const font = `notes__text--${settings.fontSize}${settings.monospace ? " notes__text--mono" : ""}`;
  return (
    <div className="notes" onClick={stop}>
      <div className="notes__header">
        <span className="notes__title">
          <StickyNote {...iconProps} className="notes__icon" /> Note rapide
        </span>
        <span className="notes__meta">
          <AnimatePresence initial={false}>
            {status && (
              <motion.span
                key={note.status}
                className={`notes__status${note.status === "error" ? " notes__status--error" : ""}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={FADE}
                role={note.status === "error" ? "alert" : "status"}
              >
                {status}
              </motion.span>
            )}
          </AnimatePresence>
          {counter && <span className="notes__counter">{counter}</span>}
          {note.canUndo ? (
            <button type="button" className="notes__action" onClick={note.undo}>
              <Undo2 {...iconProps} /> Annuler
            </button>
          ) : (
            <button type="button" className="notes__action" onClick={note.clear} disabled={note.text === ""}>
              <Eraser {...iconProps} /> Effacer
            </button>
          )}
        </span>
      </div>
      <textarea
        className={`notes__text ${font}`}
        value={note.text}
        onChange={(e) => note.change(e.target.value)}
        onKeyDown={keepKeys}
        onWheel={(e) => e.stopPropagation()}
        placeholder="Une idée, une liste, un rappel…"
        aria-label="Note rapide"
        maxLength={MAX_NOTE_CHARS * 2}
        spellCheck
        lang="fr"
      />
    </div>
  );
}
