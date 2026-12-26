import type { CSSProperties, ReactNode } from "react";
import { Cpu, MemoryStick, Network as EthernetIcon, WifiOff } from "lucide-react";
import { ICON_SM, ICON_STROKE } from "../../shell/icons";
import { batteryDetail, batteryTitle, formatRate, memoryGb, memoryRatio, networkName, percentText } from "./format";
import type { SliderId, SystemLayout, TileId } from "./layout";
import type { SystemSettings } from "./settings";
import { BatteryIcon, BrightnessIcon, VolumeIcon, WifiIcon } from "./SystemIcons";
import { batteryLevel, clampPercent, loadLevel, volumeLevel, wifiLevel } from "./status";
import type { SystemState } from "./types";
import type { SystemController } from "./useSystem";
import { useSliderValue } from "./useSliderValue";

const ratio = (value: number) => ({ "--ratio": value }) as CSSProperties;
const small = { size: ICON_SM, strokeWidth: ICON_STROKE, "aria-hidden": true } as const;

interface SliderProps {
  label: string;
  leading: ReactNode;
  remote: number;
  muted?: boolean;
  send: (percent: number) => void;
}

function SystemSlider({ label, leading, remote, muted = false, send }: SliderProps) {
  const slider = useSliderValue(remote, send);
  const shown = muted ? 0 : slider.value;
  return (
    <div className="system-row">
      {leading}
      <input
        className="system-slider"
        type="range"
        min={0}
        max={100}
        value={slider.value}
        onChange={(e) => slider.change(clampPercent(Number(e.target.value)))}
        style={ratio(shown / 100)}
        aria-label={label}
        aria-valuetext={percentText(slider.value, muted)}
      />
      <span className="system-row__value">{percentText(slider.value, muted)}</span>
    </div>
  );
}

function Sliders({ ids, system }: { ids: SliderId[]; system: SystemController }) {
  const { state, control } = system;
  return (
    <div className="system-sliders">
      {ids.map((id) => {
        if (id === "volume" && state.volume) {
          const { percent, muted } = state.volume;
          return (
            <SystemSlider
              key={id}
              label="Volume"
              remote={percent}
              muted={muted}
              send={(p) => control({ type: "setVolume", percent: p })}
              leading={
                <button
                  type="button"
                  className="ui-icon-button system-row__lead"
                  onClick={() => control({ type: "toggleMute" })}
                  aria-label={muted ? "Réactiver le son" : "Couper le son"}
                  aria-pressed={muted}
                >
                  <VolumeIcon level={volumeLevel(percent, muted)} />
                </button>
              }
            />
          );
        }
        if (id === "brightness" && state.brightness !== null) {
          return (
            <SystemSlider
              key={id}
              label="Luminosité"
              remote={state.brightness}
              send={(p) => control({ type: "setBrightness", percent: p })}
              leading={
                <span className="system-row__lead system-row__lead--icon">
                  <BrightnessIcon />
                </span>
              }
            />
          );
        }
        return null;
      })}
    </div>
  );
}

interface TileProps {
  icon: ReactNode;
  label: string;
  value: string;
  detail?: string | null;
  /** 0–1 gauge under the value, or none. */
  gauge?: number | null;
  tone?: string;
}

function Tile({ icon, label, value, detail, gauge, tone }: TileProps) {
  return (
    <div className={`system-tile${tone ? ` system-tile--${tone}` : ""}`}>
      <span className="system-tile__label">
        {icon}
        <span className="system-tile__text">{label}</span>
      </span>
      <span className="system-tile__value">{value}</span>
      {gauge !== undefined && gauge !== null ? (
        <span className="system-tile__gauge" style={ratio(gauge)}>
          <span className="system-tile__fill" />
        </span>
      ) : (
        <span className="system-tile__detail">{detail ?? ""}</span>
      )}
    </div>
  );
}

function tile(id: TileId, state: SystemState, settings: SystemSettings): ReactNode {
  const stats = state.stats;
  switch (id) {
    case "cpu": {
      const cpu = stats?.cpuPercent ?? null;
      return (
        <Tile key={id} icon={<Cpu {...small} />} label="Processeur" value={cpu === null ? "—" : `${cpu} %`} gauge={cpu === null ? 0 : cpu / 100} tone={cpu === null ? undefined : loadLevel(cpu)} />
      );
    }
    case "memory": {
      const used = stats ? memoryRatio(stats) : 0;
      return (
        <Tile
          key={id}
          icon={<MemoryStick {...small} />}
          label="Mémoire"
          value={stats ? `${memoryGb(stats.memoryUsedMb)} / ${memoryGb(stats.memoryTotalMb)} Go` : "—"}
          gauge={used}
          tone={stats ? loadLevel(used * 100) : undefined}
        />
      );
    }
    case "battery": {
      const battery = state.battery;
      if (!battery) return null;
      const level = batteryLevel(battery);
      return (
        <Tile
          key={id}
          icon={<BatteryIcon level={level} />}
          label={batteryTitle(battery)}
          value={`${battery.percent} %`}
          detail={batteryDetail(battery)}
          gauge={batteryDetail(battery) === null ? battery.percent / 100 : null}
          tone={level === "low" ? "high" : level === "charging" ? "charging" : undefined}
        />
      );
    }
    case "network": {
      const network = stats?.network ?? null;
      const kind = network?.kind ?? (state.wifi ? "wifi" : "offline");
      const icon = kind === "ethernet" ? <EthernetIcon {...small} /> : kind === "offline" ? <WifiOff {...small} /> : <WifiIcon level={wifiLevel(state.wifi?.signal ?? 100)} />;
      const down = network ? `↓ ${formatRate(network.downBytesPerSec, settings.rateUnit)}` : state.wifi ? `${state.wifi.signal} %` : "—";
      const up = network ? `↑ ${formatRate(network.upBytesPerSec, settings.rateUnit)}` : null;
      return <Tile key={id} icon={icon} label={networkName(network, state.wifi)} value={down} detail={up} />;
    }
  }
}

/** Sliders (volume, brightness) above the measure tiles; only what this PC has is shown. */
export function HardwareView({ system, layout, settings }: { system: SystemController; layout: SystemLayout; settings: SystemSettings }) {
  return (
    <div className="system-hardware">
      {layout.sliders.length > 0 && <Sliders ids={layout.sliders} system={system} />}
      {layout.tiles.length > 0 && (
        <div className="system-tiles" style={{ "--columns": layout.columns } as CSSProperties}>
          {layout.tiles.map((id) => tile(id, system.state, settings))}
        </div>
      )}
    </div>
  );
}
