import type { ChangeEvent, CSSProperties, MouseEvent } from "react";
import { BatteryIcon, BrightnessIcon, VolumeIcon, WifiIcon } from "./SystemIcons";
import { batteryLabel, batteryLevel, setVolumeAction, volumeLevel, wifiLabel, wifiLevel } from "./status";
import type { Osd, SystemAction, SystemState } from "./types";
import "./system.css";

export const SYSTEM_PANEL_HEIGHT = 52;

const ratio = (percent: number) => ({ "--ratio": percent / 100 }) as CSSProperties;

/** Compact OSD shown for a moment after a volume or brightness change. */
export function SystemOsd({ osd }: { osd: Osd }) {
  const shown = osd.muted ? 0 : osd.percent;
  return (
    <span className="system-osd">
      {osd.kind === "volume" ? <VolumeIcon level={volumeLevel(osd.percent, osd.muted)} /> : <BrightnessIcon />}
      <span className="system-bar" style={ratio(shown)}>
        <span className="system-bar__fill" />
      </span>
      <span className="system-osd__value">{osd.muted ? "Muet" : `${osd.percent}`}</span>
    </span>
  );
}

interface PanelProps {
  state: SystemState;
  onControl: (action: SystemAction) => void;
}

/** Status row of the expanded island: volume slider + brightness, battery and Wi-Fi. */
export function SystemPanel({ state, onControl }: PanelProps) {
  const stop = (event: MouseEvent) => event.stopPropagation(); // controls must not collapse the island
  const toggleMute = () => onControl({ type: "toggleMute" });
  const setVolume = (event: ChangeEvent<HTMLInputElement>) => onControl(setVolumeAction(Number(event.target.value)));
  return (
    <div className="system-panel" onClick={stop}>
      {state.volume && (
        <div className="system-volume">
          <button
            type="button"
            className="ui-icon-button system-mute"
            onClick={toggleMute}
            aria-label={state.volume.muted ? "Réactiver le son" : "Couper le son"}
          >
            <VolumeIcon level={volumeLevel(state.volume.percent, state.volume.muted)} />
          </button>
          <input
            className="system-slider"
            type="range"
            min={0}
            max={100}
            value={state.volume.percent}
            onChange={setVolume}
            style={ratio(state.volume.muted ? 0 : state.volume.percent)}
            aria-label="Volume"
          />
          <span className="system-volume__value">{state.volume.muted ? "Muet" : `${state.volume.percent} %`}</span>
        </div>
      )}
      <div className="system-chips">
        {state.brightness !== null && (
          <span className="system-chip" title="Luminosité">
            <BrightnessIcon />
            {state.brightness} %
          </span>
        )}
        {state.battery && (
          <span className="system-chip" title="Batterie">
            <BatteryIcon level={batteryLevel(state.battery)} />
            {batteryLabel(state.battery)}
          </span>
        )}
        {state.wifi && (
          <span className="system-chip system-chip--wifi" title="Wi-Fi">
            <WifiIcon level={wifiLevel(state.wifi.signal)} />
            <span className="system-chip__text">{wifiLabel(state.wifi)}</span>
          </span>
        )}
      </div>
    </div>
  );
}
