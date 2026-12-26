import type { CSSProperties, MouseEvent } from "react";
import { motion } from "motion/react";
import { BatteryCharging, BatteryLow, BatteryMedium, Camera, Keyboard, Mic } from "lucide-react";
import { ICON_MD, ICON_STROKE } from "../../shell/icons";
import { alertText, alertTone, type SystemAlert } from "./alerts";
import { devicesInUse, privacyText } from "./privacy";
import { HardwareView } from "./HardwareView";
import { availableViews, type SystemLayout, type SystemView } from "./layout";
import { MixerView } from "./MixerView";
import { OutputsView } from "./OutputsView";
import type { SystemSettings } from "./settings";
import { BrightnessIcon, VolumeIcon } from "./SystemIcons";
import { volumeLevel } from "./status";
import type { Osd, SystemState } from "./types";
import { usePeak, useSystemWatch, type SystemController } from "./useSystem";
import "./system.css";

const ratio = (percent: number) => ({ "--ratio": percent / 100 }) as CSSProperties;
const VIEW_SWAP = { type: "spring", duration: 0.32, bounce: 0.12 } as const;
const VIEW_LABELS: Record<SystemView, string> = { hardware: "Matériel", mixer: "Mixeur", outputs: "Sorties" };
const alertIconProps = { size: ICON_MD, strokeWidth: ICON_STROKE, "aria-hidden": true } as const;
const ALERT_ICONS = { charging: BatteryCharging, unplugged: BatteryMedium, lowBattery: BatteryLow, cameraOn: Camera, microphoneOn: Mic, capsOn: Keyboard, capsOff: Keyboard } as const;

/** Closed-island alert: charger, low battery, Caps Lock. */
export function SystemAlertBadge({ alert }: { alert: SystemAlert }) {
  const Icon = ALERT_ICONS[alert.kind];
  return (
    <span className={`system-alert system-alert--${alertTone(alert.kind)}`} role="status">
      <Icon {...alertIconProps} />
      <span className="system-alert__text">{alertText(alert)}</span>
    </span>
  );
}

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

/** Live output level: a short bar that follows the sound (only this element re-renders). */
function PeakMeter() {
  const level = usePeak();
  return (
    <span className="system-peak" title="Niveau de sortie" aria-hidden>
      <span className="system-peak__fill" style={ratio(level)} />
    </span>
  );
}

interface SwitchProps {
  views: SystemView[];
  view: SystemView;
  count: number;
  onChange: (view: SystemView) => void;
}

function ViewSwitch({ views, view, count, onChange }: SwitchProps) {
  return (
    <div className="system-switch" role="tablist" aria-label="Vue de l'onglet Système">
      {views.map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={view === id}
          className={`system-switch__item${view === id ? " system-switch__item--on" : ""}`}
          onClick={() => onChange(id)}
        >
          {view === id && <motion.span layoutId="system-switch" className="system-switch__thumb" transition={VIEW_SWAP} />}
          <span className="system-switch__label">
            {VIEW_LABELS[id]}
            {id === "mixer" && count > 0 && <span className="system-switch__count">{count}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

interface PanelProps {
  system: SystemController;
  layout: SystemLayout;
  settings: SystemSettings;
  mixerCount: number;
}

/** The system tab: hardware controls and measures, or the per-app volume mixer. */
export function SystemPanel({ system, layout, settings, mixerCount }: PanelProps) {
  useSystemWatch();
  const stop = (event: MouseEvent) => event.stopPropagation(); // controls must not collapse the island
  const views = availableViews(settings);
  return (
    <div className="system-panel" onClick={stop} style={{ height: layout.height }}>
      {layout.header && (
        <div className="system-header">
          {views.length > 1 ? (
            <ViewSwitch views={views} view={layout.view} count={mixerCount} onChange={system.setView} />
          ) : (
            <span className="system-header__title">Matériel</span>
          )}
          {settings.showPeak && system.state.volume && <PeakMeter />}
        </div>
      )}
      {layout.view === "mixer" && <MixerView system={system} silent={settings.mixerSilent} />}
      {layout.view === "outputs" && <OutputsView system={system} />}
      {layout.view === "hardware" && <HardwareView system={system} layout={layout} settings={settings} />}
    </div>
  );
}

/** Closed-island dots: green while the camera is used, orange for the microphone. */
export function PrivacyDots({ state }: { state: SystemState }) {
  return (
    <span className="privacy-dots" role="status">
      {devicesInUse(state).map((device) => (
        <span key={device} className={`privacy-dot privacy-dot--${device}`} title={privacyText(device, state)} aria-label={privacyText(device, state)} />
      ))}
    </span>
  );
}
