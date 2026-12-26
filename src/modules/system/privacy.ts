/** Camera / microphone dots of the closed island (pure: no React). */
import type { SystemState } from "./types";

export type PrivacyDevice = "camera" | "microphone";

const DEVICE_NAMES: Record<PrivacyDevice, string> = { camera: "Caméra", microphone: "Micro" };

/** The devices in use, camera first (like a phone's green dot before its orange one). */
export function devicesInUse(state: SystemState): PrivacyDevice[] {
  const devices: PrivacyDevice[] = [];
  if (state.camera.length > 0) devices.push("camera");
  if (state.microphone.length > 0) devices.push("microphone");
  return devices;
}

/** "Caméra utilisée par Zoom" — read by screen readers and shown on hover. */
export function privacyText(device: PrivacyDevice, state: SystemState): string {
  const apps = device === "camera" ? state.camera : state.microphone;
  const used = device === "camera" ? "utilisée" : "utilisé";
  return apps.length > 0 ? `${DEVICE_NAMES[device]} ${used} par ${apps.join(", ")}` : `${DEVICE_NAMES[device]} ${used}`;
}
