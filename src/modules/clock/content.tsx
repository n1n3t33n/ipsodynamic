import type { IslandContent } from "../../shell/contents";
import { useSystemSettings } from "../system/settings";
import { useLiveSystemState } from "../system/useLiveState";
import { CLOCK_PRIORITY, clockPanelHeight } from "./clock";
import { ClockBadge, OverviewPanel } from "./ClockViews";
import { useOverviewSettings } from "./settings";
import { useClock } from "./useClock";
import { formatTemperature } from "./weather";
import { useWeather } from "./useWeather";

/** The overview: clock, battery ring and network rates; its time also fills the closed
 *  island when nothing else shows. `systemOn`: the system module runs (battery, network). */
export function useClockContent(systemOn: boolean): IslandContent {
  const now = useClock();
  const settings = useOverviewSettings();
  const rateUnit = useSystemSettings().rateUnit;
  const wantsSystem = systemOn && (settings.showBattery || settings.showNetwork);
  const system = useLiveSystemState(wantsSystem);
  const showNetwork = systemOn && settings.showNetwork;
  const weather = useWeather(settings.showWeather);
  const pillTemperature = settings.weatherInPill && weather.weather ? formatTemperature(weather.weather.temperatureC) : null;
  return {
    id: "clock",
    priority: CLOCK_PRIORITY,
    badge: <ClockBadge now={now} temperature={pillTemperature} />,
    panel: (
      <OverviewPanel
        settings={settings}
        battery={system.battery}
        showNetwork={showNetwork}
        network={system.stats?.network ?? null}
        rateUnit={rateUnit}
        weather={weather.weather}
        onRefreshWeather={weather.refresh}
      />
    ),
    panelHeight: clockPanelHeight(settings.clockStyle, settings.showDate),
    tab: "overview",
    pill: "time",
    narrow: true,
  };
}
