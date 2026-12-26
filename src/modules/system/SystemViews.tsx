import type { CSSProperties, MouseEvent } from "react";
import { motion } from "motion/react";
import { HardwareView } from "./HardwareView";
import type { SystemLayout, SystemView } from "./layout";
import { MixerView } from "./MixerView";
import type { SystemSettings } from "./settings";
import { BrightnessIcon, VolumeIcon } from "./SystemIcons";
import { volumeLevel } from "./status";
import type { Osd } from "./types";
import { usePeak, useSystemWatch, type SystemController } from "./useSystem";
import "./system.css";

const ratio = (percent: number) => ({ "--ratio": percent / 100 }) as CSSProperties;
const VIEW_SWAP = { type: "spring", duration: 0.32, bounce: 0.12 } as const;
const VIEWS: { id: SystemView; label: string }[] = [
  { id: "hardware", label: "Matériel" },
  { id: "mixer", label: "Mixeur" },
];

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

function ViewSwitch({ view, count, onChange }: { view: SystemView; count: number; onChange: (view: SystemView) => void }) {
  return (
    <div className="system-switch" role="tablist" aria-label="Matériel ou mixeur">
      {VIEWS.map((v) => (
        <button
          key={v.id}
          type="button"
          role="tab"
          aria-selected={view === v.id}
          className={`system-switch__item${view === v.id ? " system-switch__item--on" : ""}`}
          onClick={() => onChange(v.id)}
        >
          {view === v.id && <motion.span layoutId="system-switch" className="system-switch__thumb" transition={VIEW_SWAP} />}
          <span className="system-switch__label">
            {v.label}
            {v.id === "mixer" && count > 0 && <span className="system-switch__count">{count}</span>}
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
  return (
    <div className="system-panel" onClick={stop} style={{ height: layout.height }}>
      {layout.header && (
        <div className="system-header">
          {settings.showMixer ? (
            <ViewSwitch view={layout.view} count={mixerCount} onChange={system.setView} />
          ) : (
            <span className="system-header__title">Matériel</span>
          )}
          {settings.showPeak && system.state.volume && <PeakMeter />}
        </div>
      )}
      {layout.view === "mixer" ? (
        <MixerView system={system} silent={settings.mixerSilent} />
      ) : (
        <HardwareView system={system} layout={layout} settings={settings} />
      )}
    </div>
  );
}
