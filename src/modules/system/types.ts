/** Mirror `modules::system::model`. */
export interface Volume {
  percent: number;
  muted: boolean;
}

export interface Battery {
  percent: number;
  charging: boolean;
  plugged: boolean;
}

export interface Wifi {
  ssid: string | null;
  signal: number;
}

export interface SystemState {
  volume: Volume | null;
  brightness: number | null;
  battery: Battery | null;
  wifi: Wifi | null;
}

export type OsdKind = "volume" | "brightness";

export interface Osd {
  kind: OsdKind;
  percent: number;
  muted: boolean;
}

export type SystemAction = { type: "setVolume"; percent: number } | { type: "stepVolume"; delta: number } | { type: "toggleMute" };
