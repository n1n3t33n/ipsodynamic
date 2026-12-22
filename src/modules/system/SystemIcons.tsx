import {
  BatteryCharging,
  BatteryFull,
  BatteryLow,
  BatteryMedium,
  Sun,
  Volume,
  Volume1,
  Volume2,
  VolumeX,
  Wifi,
  WifiLow,
  WifiZero,
  type LucideIcon,
} from "lucide-react";
import { ICON_MD, ICON_STROKE } from "../../shell/icons";
import type { BatteryLevel, VolumeLevel, WifiLevel } from "./status";

const VOLUME: Record<VolumeLevel, LucideIcon> = { muted: VolumeX, low: Volume, mid: Volume1, high: Volume2 };
const BATTERY: Record<BatteryLevel, LucideIcon> = { charging: BatteryCharging, low: BatteryLow, mid: BatteryMedium, full: BatteryFull };
const WIFI: Record<WifiLevel, LucideIcon> = { weak: WifiZero, fair: WifiLow, strong: Wifi };

const props = { size: ICON_MD, strokeWidth: ICON_STROKE, "aria-hidden": true } as const;

export const VolumeIcon = ({ level }: { level: VolumeLevel }) => {
  const Icon = VOLUME[level];
  return <Icon {...props} />;
};

export const BatteryIcon = ({ level }: { level: BatteryLevel }) => {
  const Icon = BATTERY[level];
  return <Icon {...props} className={level === "low" ? "system-icon--warning" : undefined} />;
};

export const WifiIcon = ({ level }: { level: WifiLevel }) => {
  const Icon = WIFI[level];
  return <Icon {...props} />;
};

export const BrightnessIcon = () => <Sun {...props} />;
