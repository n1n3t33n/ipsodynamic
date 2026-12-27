import type { IslandContent } from "../../shell/contents";
import { useTimerSettings } from "./settings";
import { ALERT_PRIORITY, IDLE_PRIORITY, isRunning, RUNNING_PRIORITY, soonest, timersPanelHeight } from "./timers";
import { TimersBadge, TimersPanel } from "./TimersViews";
import { useTimers } from "./useTimers";

/** The timers' contribution: the "Minuteurs" tab, and on the closed island the countdown that
 *  ends first, or an alert when one ends. Only present while the module is on. */
export function useTimersContent(enabled: boolean): IslandContent | null {
  const timers = useTimers(useTimerSettings(), enabled);
  if (!enabled) return null;
  const next = soonest(timers.timers, timers.now);
  const running = timers.timers.filter(isRunning).length;
  const hasBadge = timers.alert !== null || next !== undefined;
  return {
    id: "timers",
    priority: timers.alert ? ALERT_PRIORITY : next ? RUNNING_PRIORITY : IDLE_PRIORITY,
    badge: hasBadge ? <TimersBadge alert={timers.alert} timer={next} now={timers.now} /> : null,
    panel: <TimersPanel timers={timers} />,
    panelHeight: timersPanelHeight(timers.view, timers.timers.length),
    tab: "timers",
    count: running > 0 ? running : undefined,
    pill: "timers",
    signal: timers.alert ? "alert" : running > 0 ? "timer" : undefined,
  };
}
