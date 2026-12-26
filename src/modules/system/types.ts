/** Mirror `modules::system::model`. */
export interface Volume {
  percent: number;
  muted: boolean;
}

export interface Battery {
  percent: number;
  charging: boolean;
  plugged: boolean;
  /** Full charge against design capacity, when Windows reports it. */
  health: number | null;
}

export interface Wifi {
  ssid: string | null;
  signal: number;
}

export type NetworkKind = "wifi" | "ethernet" | "offline";

export interface Network {
  kind: NetworkKind;
  downBytesPerSec: number;
  upBytesPerSec: number;
}

/** Measured only while the system tab is open. */
export interface Stats {
  cpuPercent: number | null;
  memoryUsedMb: number;
  memoryTotalMb: number;
  network: Network | null;
}

export interface SystemState {
  volume: Volume | null;
  brightness: number | null;
  battery: Battery | null;
  wifi: Wifi | null;
  stats: Stats | null;
  capsLock: boolean;
  numLock: boolean;
  /** Apps using the camera or the microphone right now. */
  camera: string[];
  microphone: string[];
}

/** An audio output (speakers, headphones…). */
export interface OutputDevice {
  id: string;
  name: string;
  default: boolean;
}

export type OsdKind = "volume" | "brightness";

export interface Osd {
  kind: OsdKind;
  percent: number;
  muted: boolean;
}

/** One program of the volume mixer (all its audio sessions). */
export interface AppAudio {
  id: string;
  name: string;
  percent: number;
  muted: boolean;
  active: boolean;
  /** `data:image/png` of the program's icon, when asked for and found. */
  icon: string | null;
}

export type SystemAction =
  | { type: "setVolume"; percent: number }
  | { type: "stepVolume"; delta: number }
  | { type: "toggleMute" }
  | { type: "setBrightness"; percent: number }
  | { type: "setAppVolume"; id: string; percent: number }
  | { type: "toggleAppMute"; id: string }
  | { type: "setOutput"; id: string };
