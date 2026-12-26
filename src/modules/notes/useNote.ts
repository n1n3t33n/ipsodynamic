import { useCallback, useEffect, useRef, useState } from "react";
import { getNote, setNote } from "./ipc";
import { clampNote, SAVE_DELAY_MS, SAVED_VISIBLE_MS, UNDO_MS, type SaveStatus } from "./note";

export interface NoteController {
  text: string;
  status: SaveStatus;
  /** "Effacer" was just pressed: the previous text can be put back. */
  canUndo: boolean;
  change: (text: string) => void;
  clear: () => void;
  undo: () => void;
}

/** Controller of the quick note: loads it, saves it a moment after typing stops, and
 *  keeps the text that "Effacer" removed for a few seconds. */
export function useNote(enabled: boolean): NoteController {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [undoText, setUndoText] = useState<string | null>(null);
  const pending = useRef<string | null>(null);
  const timer = useRef<number | null>(null);

  const save = useCallback((value: string) => {
    pending.current = null;
    setStatus("saving");
    setNote(value)
      .then(() => setStatus((s) => (pending.current === null && s === "saving" ? "saved" : s)))
      .catch((e) => {
        console.error("[notes] cannot save the note", e);
        setStatus("error");
      });
  }, []);

  const flush = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    if (pending.current !== null) save(pending.current);
  }, [save]);

  // Load when the module is switched on; save what is pending when it goes away.
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    getNote()
      .then((saved) => live && pending.current === null && setText(saved))
      .catch((e) => console.error("[notes] cannot load the note", e));
    return () => {
      live = false;
      flush();
    };
  }, [enabled, flush]);

  // "Enregistrée" is a confirmation, not a state: it fades after a moment.
  useEffect(() => {
    if (status !== "saved") return;
    const id = window.setTimeout(() => setStatus((s) => (s === "saved" ? "idle" : s)), SAVED_VISIBLE_MS);
    return () => window.clearTimeout(id);
  }, [status]);

  useEffect(() => {
    if (undoText === null) return;
    const id = window.setTimeout(() => setUndoText(null), UNDO_MS);
    return () => window.clearTimeout(id);
  }, [undoText]);

  const change = useCallback(
    (value: string) => {
      const next = clampNote(value);
      setText(next);
      setUndoText(null);
      pending.current = next;
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
    },
    [flush],
  );

  const clear = useCallback(() => {
    if (text === "") return;
    setUndoText(text);
    setText("");
    pending.current = "";
    flush();
  }, [text, flush]);

  const undo = useCallback(() => {
    if (undoText === null) return;
    setText(undoText);
    setUndoText(null);
    pending.current = undoText;
    flush();
  }, [undoText, flush]);

  return { text, status, canUndo: undoText !== null, change, clear, undo };
}
