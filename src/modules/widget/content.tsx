import { useMemo } from "react";
import type { AmbientSignal, IslandContent } from "../../shell/contents";
import { CLOCK_PRIORITY } from "../clock/clock";
import { useClock } from "../clock/useClock";
import { useLiveSystemState } from "../system/useLiveState";
import { snapshotAt } from "./sandbox";
import { useWidgetSettings } from "./settings";
import { useWidget } from "./useWidget";
import { WIDGET_PANEL_HEIGHT, WidgetBadge, WidgetPanel } from "./WidgetViews";

/** In the closed island, the widget's text comes just before the time. */
const WIDGET_PILL_PRIORITY = CLOCK_PRIORITY + 0.5;

/** The scriptable widget: a line in the overview (and, if wanted, on the closed island).
 *  `signals`: what the other modules say is happening; `systemOn`: battery is readable. */
export function useWidgetContent(signals: readonly AmbientSignal[], systemOn: boolean): IslandContent | null {
  const settings = useWidgetSettings();
  const now = useClock();
  const battery = useLiveSystemState(settings.enabled && systemOn).battery;
  const music = signals.includes("music");
  const timer = signals.includes("timer");
  const alert = signals.includes("alert");
  const minute = Math.floor(now.getTime() / 60_000);
  const snapshot = useMemo(
    () => snapshotAt(new Date(minute * 60_000), { music, timer, alert }, battery ? { percent: battery.percent, charging: battery.charging } : null),
    [minute, music, timer, alert, battery],
  );
  const result = useWidget(settings.code, settings.interval, settings.enabled, snapshot);
  if (!settings.enabled) return null;
  const pillText = settings.inPill && result?.ok && result.text ? result.text : null;
  return {
    id: "widget",
    priority: pillText ? WIDGET_PILL_PRIORITY : CLOCK_PRIORITY - 1,
    badge: pillText ? <WidgetBadge text={pillText} /> : null,
    panel: <WidgetPanel result={result} />,
    panelHeight: WIDGET_PANEL_HEIGHT,
    tab: "overview",
  };
}
