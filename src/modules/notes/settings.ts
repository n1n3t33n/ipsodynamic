import { useMemo } from "react";
import type { SettingsValues } from "../../core/settings/types";
import { useSettingsValues } from "../../shell/useSettings";

/** Section of the note module's settings (`modules::notes::settings_section`). */
const SECTION = "notes";

export type NoteFontSize = "small" | "normal" | "large";
const FONT_SIZES: readonly NoteFontSize[] = ["small", "normal", "large"];

export interface NoteSettings {
  fontSize: NoteFontSize;
  monospace: boolean;
}

export const DEFAULT_NOTE_SETTINGS: NoteSettings = { fontSize: "normal", monospace: false };

export function readNoteSettings(values: SettingsValues): NoteSettings {
  const raw = values[SECTION] ?? {};
  return {
    fontSize: FONT_SIZES.find((s) => s === raw.fontSize) ?? DEFAULT_NOTE_SETTINGS.fontSize,
    monospace: typeof raw.monospace === "boolean" ? raw.monospace : DEFAULT_NOTE_SETTINGS.monospace,
  };
}

/** Controller: the note's display settings, kept in sync with the settings window. */
export function useNoteSettings(): NoteSettings {
  const values = useSettingsValues();
  return useMemo(() => readNoteSettings(values), [values]);
}
