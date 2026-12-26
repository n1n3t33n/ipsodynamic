import { useMemo } from "react";
import type { SettingsValues } from "../../core/settings/types";
import { useSettingsValues } from "../../shell/useSettings";
import { DEFAULT_LAYOUT, type AppsLayout } from "./apps";

/** Section of the apps module's settings (`modules::shortcuts::settings_section`). */
const SECTION = "shortcuts";
const MIN_COLUMNS = 4;
const MAX_COLUMNS = 8;

/** The grid layout; a missing or wrong value keeps its default. "Real icons" is applied in Rust. */
export function readAppsLayout(values: SettingsValues): AppsLayout {
  const raw = values[SECTION] ?? {};
  const columns = typeof raw.columns === "number" && Number.isFinite(raw.columns) ? Math.round(raw.columns) : DEFAULT_LAYOUT.columns;
  return {
    columns: Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, columns)),
    showLabels: typeof raw.showLabels === "boolean" ? raw.showLabels : DEFAULT_LAYOUT.showLabels,
  };
}

/** Controller: the grid layout, kept in sync with the settings window. */
export function useAppsLayout(): AppsLayout {
  const values = useSettingsValues();
  return useMemo(() => readAppsLayout(values), [values]);
}
