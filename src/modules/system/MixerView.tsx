import type { CSSProperties } from "react";
import { percentText } from "./format";
import { VolumeIcon } from "./SystemIcons";
import { clampPercent, volumeLevel } from "./status";
import type { AppAudio } from "./types";
import { mixerApps } from "./layout";
import { useListRefresh, type SystemController } from "./useSystem";
import { useSliderValue } from "./useSliderValue";

const ratio = (value: number) => ({ "--ratio": value }) as CSSProperties;

function AppRow({ app, control }: { app: AppAudio; control: SystemController["control"] }) {
  const slider = useSliderValue(app.percent, (percent) => control({ type: "setAppVolume", id: app.id, percent }));
  const initial = app.name.trim().charAt(0).toUpperCase() || "?";
  return (
    <li className={`system-app${app.active ? " system-app--active" : ""}`}>
      {app.icon ? (
        <img className="system-app__icon" src={app.icon} alt="" draggable={false} />
      ) : (
        <span className="system-app__avatar" aria-hidden>
          {initial}
        </span>
      )}
      <span className="system-app__name" title={app.name}>
        {app.name}
      </span>
      <input
        className="system-slider"
        type="range"
        min={0}
        max={100}
        value={slider.value}
        onChange={(e) => slider.change(clampPercent(Number(e.target.value)))}
        style={ratio(app.muted ? 0 : slider.value / 100)}
        aria-label={`Volume de ${app.name}`}
        aria-valuetext={percentText(slider.value, app.muted)}
      />
      <span className="system-row__value">{percentText(slider.value, app.muted)}</span>
      <button
        type="button"
        className="ui-icon-button system-app__mute"
        onClick={() => control({ type: "toggleAppMute", id: app.id })}
        aria-label={app.muted ? `Réactiver le son de ${app.name}` : `Couper le son de ${app.name}`}
        aria-pressed={app.muted}
      >
        <VolumeIcon level={volumeLevel(slider.value, app.muted)} />
      </button>
    </li>
  );
}

/** One row per app that has sound open, playing ones first. */
export function MixerView({ system, silent }: { system: SystemController; silent: boolean }) {
  useListRefresh(system.refreshApps);
  const apps = mixerApps(system.apps, silent);
  if (apps.length === 0) {
    return <p className="system-mixer__empty">Aucune app ne joue de son pour l'instant.</p>;
  }
  return (
    <ul className="system-mixer" aria-label="Volume par application">
      {apps.map((app) => (
        <AppRow key={app.id} app={app} control={system.control} />
      ))}
    </ul>
  );
}
