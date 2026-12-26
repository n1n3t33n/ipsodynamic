import {
  ArrowDown,
  ArrowUp,
  BatteryCharging,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { ICON_SM, ICON_STROKE } from "../../shell/icons";
import { formatRate } from "../system/format";
import type { RateUnit } from "../system/settings";
import type { Battery, Network } from "../system/types";
import { useSystemWatch } from "../system/useSystem";
import { formatDate, formatSeconds, formatTime, handAngles, ringOffset } from "./clock";
import { batteryTone } from "./overview";
import type { OverviewSettings } from "./settings";
import { useClock } from "./useClock";
import { formatTemperature, weatherText, type Sky, type Weather } from "./weather";
import "./clock.css";

const iconProps = { size: ICON_SM, strokeWidth: ICON_STROKE, "aria-hidden": true } as const;

/** Display only: the time in the closed island. */
export function ClockBadge({ now, temperature }: { now: Date; temperature: string | null }) {
  return (
    <span className="clock-badge">
      <time dateTime={now.toISOString()}>{formatTime(now)}</time>
      {temperature && <span className="clock-badge__weather">{temperature}</span>}
    </span>
  );
}

const DIAL = 76;
const CENTER = DIAL / 2;
const TICKS = Array.from({ length: 12 }, (_, i) => i * 30);

/** Display only: a dial with hour marks and hands. */
function AnalogClock({ now, seconds }: { now: Date; seconds: boolean }) {
  const angles = handAngles(now);
  const hand = (angle: number, length: number, className: string) => (
    <line
      className={className}
      x1={CENTER}
      y1={CENTER + 5}
      x2={CENTER}
      y2={CENTER - length}
      transform={`rotate(${angle} ${CENTER} ${CENTER})`}
    />
  );
  return (
    <svg className="clock-dial" width={DIAL} height={DIAL} viewBox={`0 0 ${DIAL} ${DIAL}`} role="img" aria-label={formatTime(now)}>
      <circle className="clock-dial__face" cx={CENTER} cy={CENTER} r={CENTER - 1} />
      {TICKS.map((angle) => (
        <line
          key={angle}
          className={angle % 90 === 0 ? "clock-dial__tick clock-dial__tick--major" : "clock-dial__tick"}
          x1={CENTER}
          y1={4}
          x2={CENTER}
          y2={angle % 90 === 0 ? 10 : 8}
          transform={`rotate(${angle} ${CENTER} ${CENTER})`}
        />
      ))}
      {hand(angles.hour, 18, "clock-dial__hour")}
      {hand(angles.minute, 28, "clock-dial__minute")}
      {seconds && hand(angles.second, 31, "clock-dial__second")}
      <circle className="clock-dial__pin" cx={CENTER} cy={CENTER} r={2.5} />
    </svg>
  );
}

function DigitalClock({ now, seconds }: { now: Date; seconds: boolean }) {
  return (
    <time className="clock__time" dateTime={now.toISOString()}>
      {formatTime(now)}
      {seconds && <span className="clock__seconds">{formatSeconds(now)}</span>}
    </time>
  );
}

const RING = 54;
const RING_RADIUS = 23;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** Display only: the battery level as a ring, pulsing while it charges. */
function BatteryRing({ battery }: { battery: Battery }) {
  const tone = batteryTone(battery);
  const label = `Batterie ${battery.percent} %${battery.charging ? ", en charge" : ""}`;
  return (
    <div className={`overview-ring overview-ring--${tone}${battery.charging ? " overview-ring--charging" : ""}`} role="img" aria-label={label}>
      <svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`} aria-hidden="true">
        <circle className="overview-ring__track" cx={RING / 2} cy={RING / 2} r={RING_RADIUS} />
        <circle
          className="overview-ring__level"
          cx={RING / 2}
          cy={RING / 2}
          r={RING_RADIUS}
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={ringOffset(battery.percent, RING_LENGTH)}
        />
      </svg>
      <span className="overview-ring__value">
        {battery.charging && <BatteryCharging {...iconProps} />}
        {battery.percent}
      </span>
    </div>
  );
}

const SKY_ICONS: Record<Sky, LucideIcon> = {
  clear: Sun,
  "partly-cloudy": CloudSun,
  cloudy: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
};

function skyIcon(w: Weather): LucideIcon {
  if (w.isDay) return SKY_ICONS[w.sky];
  if (w.sky === "clear") return Moon;
  return w.sky === "partly-cloudy" ? CloudMoon : SKY_ICONS[w.sky];
}

/** Display only: temperature and sky; a click asks for a fresh reading. */
function WeatherCard({ weather, onRefresh }: { weather: Weather; onRefresh: () => void }) {
  const Icon = skyIcon(weather);
  const text = weatherText(weather);
  return (
    <button type="button" className="overview-weather" onClick={onRefresh} title={`${text} — cliquer pour actualiser`} aria-label={`Météo : ${text}. Actualiser`}>
      <Icon size={20} strokeWidth={ICON_STROKE} aria-hidden />
      <span className="overview-weather__text">
        <span className="overview-weather__temp">{formatTemperature(weather.temperatureC)}</span>
        <span className="overview-weather__sky">{weather.city || weather.label}</span>
      </span>
    </button>
  );
}

/** Display only: download and upload rates; the measures run while it is shown. */
function NetworkRates({ network, unit }: { network: Network | null; unit: RateUnit }) {
  useSystemWatch();
  return (
    <dl className="overview-rates" aria-label="Débit réseau">
      <div className="overview-rates__row">
        <dt>
          <ArrowDown {...iconProps} />
          <span className="overview-rates__label">Descendant</span>
        </dt>
        <dd>{network ? formatRate(network.downBytesPerSec, unit) : "—"}</dd>
      </div>
      <div className="overview-rates__row">
        <dt>
          <ArrowUp {...iconProps} />
          <span className="overview-rates__label">Montant</span>
        </dt>
        <dd>{network ? formatRate(network.upBytesPerSec, unit) : "—"}</dd>
      </div>
    </dl>
  );
}

export interface OverviewPanelProps {
  settings: OverviewSettings;
  battery: Battery | null;
  /** Network rates are shown (the system module is on and the option too). */
  showNetwork: boolean;
  network: Network | null;
  rateUnit: RateUnit;
  /** Null while the option is off or before the first answer. */
  weather: Weather | null;
  onRefreshWeather: () => void;
}

/** Display only: clock, date and the optional indicators. It ticks by itself. */
export function OverviewPanel({ settings, battery, showNetwork, network, rateUnit, weather, onRefreshWeather }: OverviewPanelProps) {
  const now = useClock(settings.showSeconds);
  const ring = settings.showBattery && battery !== null;
  const side = ring || showNetwork || weather !== null;
  return (
    <div className={`clock${side ? " clock--side" : ""}`}>
      <div className={`clock__main clock__main--${settings.clockStyle}`}>
        {settings.clockStyle === "analog" ? <AnalogClock now={now} seconds={settings.showSeconds} /> : <DigitalClock now={now} seconds={settings.showSeconds} />}
        {settings.showDate && <p className="clock__date">{formatDate(now)}</p>}
      </div>
      {side && (
        <div className="clock__side">
          {weather && <WeatherCard weather={weather} onRefresh={onRefreshWeather} />}
          {showNetwork && <NetworkRates network={network} unit={rateUnit} />}
          {ring && battery && <BatteryRing battery={battery} />}
        </div>
      )}
    </div>
  );
}
