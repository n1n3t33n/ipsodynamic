import type { IslandContent } from "../../shell/contents";
import { NOTE_PANEL_PX, NOTES_PRIORITY } from "./note";
import { NotePanel } from "./NotesViews";
import { useNoteSettings } from "./settings";
import { useNote } from "./useNote";

/** The quick note's contribution: its own tab, nothing on the closed island. */
export function useNotesContent(enabled: boolean): IslandContent | null {
  const note = useNote(enabled);
  const settings = useNoteSettings();
  if (!enabled) return null;
  return {
    id: "notes",
    priority: NOTES_PRIORITY,
    badge: null,
    panel: <NotePanel note={note} settings={settings} />,
    panelHeight: NOTE_PANEL_PX,
    tab: "notes",
  };
}
