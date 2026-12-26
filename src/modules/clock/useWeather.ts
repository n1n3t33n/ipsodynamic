import { useCallback, useEffect, useState } from "react";
import { getWeather, WEATHER_REFRESH_MS, type Weather } from "./weather";

export interface WeatherController {
  weather: Weather | null;
  loading: boolean;
  refresh: () => void;
}

/** Controller: the weather while the option is on, refreshed every half hour. */
export function useWeather(enabled: boolean): WeatherController {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback((refresh: boolean) => {
    setLoading(true);
    getWeather(refresh)
      .then(setWeather)
      .catch((e) => console.error("[weather] cannot read the weather", e))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!enabled) return;
    load(false);
    const timer = window.setInterval(() => load(false), WEATHER_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [enabled, load]);

  const refresh = useCallback(() => load(true), [load]);
  return { weather: enabled ? weather : null, loading: enabled && loading, refresh };
}
