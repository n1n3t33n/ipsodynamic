import type { MouseEvent } from "react";
import { currentPositionMs, formatTime, headline, progressRatio } from "./progress";
import type { MediaAction, MediaState } from "./types";
import "./media.css";

export const MEDIA_PANEL_HEIGHT = 72;

function Artwork({ src, size }: { src: string | null; size: "small" | "large" }) {
  return src ? (
    <img className={`media-art media-art--${size}`} src={src} alt="" draggable={false} />
  ) : (
    <span className={`media-art media-art--${size} media-art--empty`} aria-hidden>
      ♪
    </span>
  );
}

export function MediaBadge({ state }: { state: MediaState }) {
  return (
    <span className="media-badge">
      <Artwork src={state.artwork} size="small" />
      <span className="media-badge__text">{headline(state)}</span>
    </span>
  );
}

interface ControlProps {
  label: string;
  enabled: boolean;
  action: MediaAction;
  onControl: (action: MediaAction) => void;
  path: string;
}

function ControlButton({ label, enabled, action, onControl, path }: ControlProps) {
  const click = (event: MouseEvent) => {
    event.stopPropagation(); // a control click must not collapse the island
    onControl(action);
  };
  return (
    <button type="button" className="media-button" aria-label={label} title={label} disabled={!enabled} onClick={click}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
        <path d={path} fill="currentColor" />
      </svg>
    </button>
  );
}

const ICONS = {
  previous: "M6 5h2v14H6zM20 5v14L9.5 12z",
  next: "M16 5h2v14h-2zM4 5v14l10.5-7z",
  play: "M7 4.5v15L19.5 12z",
  pause: "M6.5 5h4v14h-4zM13.5 5h4v14h-4z",
};

interface PanelProps {
  state: MediaState;
  now: number;
  onControl: (action: MediaAction) => void;
}

export function MediaPanel({ state, now, onControl }: PanelProps) {
  const position = currentPositionMs(state, now);
  const playing = state.status === "playing";
  return (
    <div className="media-panel">
      <Artwork src={state.artwork} size="large" />
      <div className="media-panel__body">
        <p className="media-panel__title">{state.title}</p>
        <p className="media-panel__meta">{[state.artist, state.app].filter(Boolean).join(" · ")}</p>
        {state.durationMs > 0 && (
          <div className="media-progress">
            <span>{formatTime(position)}</span>
            <span className="media-progress__track">
              <span className="media-progress__fill" style={{ width: `${progressRatio(position, state.durationMs) * 100}%` }} />
            </span>
            <span>{formatTime(state.durationMs)}</span>
          </div>
        )}
      </div>
      <div className="media-controls">
        <ControlButton label="Précédent" enabled={state.canPrevious} action="previous" onControl={onControl} path={ICONS.previous} />
        <ControlButton
          label={playing ? "Pause" : "Lecture"}
          enabled={state.canToggle}
          action="togglePlayPause"
          onControl={onControl}
          path={playing ? ICONS.pause : ICONS.play}
        />
        <ControlButton label="Suivant" enabled={state.canNext} action="next" onControl={onControl} path={ICONS.next} />
      </div>
    </div>
  );
}
