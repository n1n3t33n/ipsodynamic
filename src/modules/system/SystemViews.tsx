import type { ChangeEvent, MouseEvent } from "react";
import { batteryLabel, setVolumeAction, wifiLabel } from "./status";
import type { Osd, SystemAction, SystemState } from "./types";
import "./system.css";

export const SYSTEM_PANEL_HEIGHT = 52;

const ICONS = {
  speaker: "M4 9h4l5-4v14l-5-4H4z",
  wave: "M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12",
  mute: "M16 9l5 6M21 9l-5 6",
  sun: "M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10zM12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1",
};

function Icon({ path, stroke = false }: { path: string; stroke?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
      <path d={path} fill={stroke ? "none" : "currentColor"} stroke={stroke ? "currentColor" : "none"} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function VolumeIcon({ muted }: { muted: boolean }) {
  return (
    <span className="system-icon">
      <Icon path={ICONS.speaker} />
      <span className="system-icon__overlay">
        <Icon path={muted ? ICONS.mute : ICONS.wave} stroke />
      </span>
    </span>
  );
}

/** Compact OSD shown for a moment after a volume or brightness change. */
export function SystemOsd({ osd }: { osd: Osd }) {
  const shown = osd.muted ? 0 : osd.percent;
  return (
    <span className="system-osd">
      {osd.kind === "volume" ? <VolumeIcon muted={osd.muted} /> : <Icon path={ICONS.sun} stroke />}
      <span className="system-bar">
        <span className="system-bar__fill" style={{ width: `${shown}%` }} />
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
          <button type="button" className="system-mute" onClick={toggleMute} aria-label={state.volume.muted ? "Réactiver le son" : "Couper le son"}>
            <VolumeIcon muted={state.volume.muted} />
          </button>
          <input
            className="system-slider"
            type="range"
            min={0}
            max={100}
            value={state.volume.percent}
            onChange={setVolume}
            aria-label="Volume"
          />
          <span className="system-volume__value">{state.volume.muted ? "Muet" : `${state.volume.percent} %`}</span>
        </div>
      )}
      <div className="system-chips">
        {state.brightness !== null && <span>☀ {state.brightness} %</span>}
        {state.battery && <span>🔋 {batteryLabel(state.battery)}</span>}
        {state.wifi && <span className="system-chips__wifi">📶 {wifiLabel(state.wifi)}</span>}
      </div>
    </div>
  );
}
