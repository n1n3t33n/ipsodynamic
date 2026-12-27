import { useMemo } from "react";
import type { SettingsValues } from "../../core/settings/types";
import { useSettingsValues } from "../../shell/useSettings";
import { WIDGET_EXAMPLE } from "./sandbox";

/** The widget lives in the overview's settings (`catalog::overview`, group "Widget"). */
const SECTION = "overview";
const MIN_INTERVAL_S = 1;
const MAX_INTERVAL_S = 60;

export interface WidgetSettings {
  enabled: boolean;
  code: string;
  /** Seconds between two renders. */
  interval: number;
  /** Its text replaces the time on the closed island. */
  inPill: boolean;
}

export const DEFAULT_WIDGET_SETTINGS: WidgetSettings = { enabled: false, code: WIDGET_EXAMPLE, interval: 5, inPill: false };

export function readWidgetSettings(values: SettingsValues): WidgetSettings {
  const raw = values[SECTION] ?? {};
  const d = DEFAULT_WIDGET_SETTINGS;
  const interval = typeof raw.widgetInterval === "number" && Number.isFinite(raw.widgetInterval) ? raw.widgetInterval : d.interval;
  return {
    enabled: typeof raw.widgetEnabled === "boolean" ? raw.widgetEnabled : d.enabled,
    code: typeof raw.widgetCode === "string" ? raw.widgetCode : d.code,
    interval: Math.min(MAX_INTERVAL_S, Math.max(MIN_INTERVAL_S, interval)),
    inPill: typeof raw.widgetInPill === "boolean" ? raw.widgetInPill : d.inPill,
  };
}

/** Controller: the widget's settings, kept in sync with the settings window. */
export function useWidgetSettings(): WidgetSettings {
  const values = useSettingsValues();
  return useMemo(() => readWidgetSettings(values), [values]);
}
