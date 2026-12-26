/** Quick note logic (pure). The text is cleaned and capped again in Rust when saved. */

/** Mirrors `modules::notes::MAX_NOTE_CHARS`. */
export const MAX_NOTE_CHARS = 4000;
/** Typing pauses this long before the note is saved. */
export const SAVE_DELAY_MS = 600;
/** How long "Enregistrée" stays in the header. */
export const SAVED_VISIBLE_MS = 1600;
/** "Effacer" can be undone for this long. */
export const UNDO_MS = 6000;
/** The counter appears when the note gets close to the limit. */
const COUNTER_FROM = 0.85;
export const NOTES_PRIORITY = 0;
export const NOTE_PANEL_PX = 172;

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/** The note as it will be saved: at most MAX_NOTE_CHARS characters (not UTF-16 units). */
export function clampNote(text: string): string {
  const chars = Array.from(text);
  return chars.length > MAX_NOTE_CHARS ? chars.slice(0, MAX_NOTE_CHARS).join("") : text;
}

export function charCount(text: string): number {
  return Array.from(text).length;
}

/** "3 520 / 4 000" once the note is close to the limit, else null. */
export function counterText(text: string): string | null {
  const count = charCount(text);
  if (count < MAX_NOTE_CHARS * COUNTER_FROM) return null;
  const format = (n: number) => n.toLocaleString("fr-FR");
  return `${format(count)} / ${format(MAX_NOTE_CHARS)}`;
}

/** What the header says about saving. */
export function statusText(status: SaveStatus): string | null {
  switch (status) {
    case "saving":
      return "Enregistrement…";
    case "saved":
      return "Enregistrée";
    case "error":
      return "Pas enregistrée";
    default:
      return null;
  }
}
