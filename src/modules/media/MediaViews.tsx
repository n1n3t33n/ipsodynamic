import type { CSSProperties, MouseEvent } from "react";
import { Music2, Pause, Play, SkipBack, SkipForward, type LucideIcon } from "lucide-react";
import { ICON_LG, ICON_STROKE } from "../../shell/icons";
import { currentPositionMs, formatTime, headline, progressRatio } from "./progress";
import type { MediaAction, MediaState } from "./types";
import "./media.css";

export const MEDIA_PANEL_HEIGHT = 72;

function Artwork({ src, size }: { src: string | null; size: "small" | "large" }) {
  return src ? (
    <img className={`media-art media-art--${size}`} src={src} alt="" draggable={false} />
  ) : (
    <span className={`media-art media-art--${size} media-art--empty`} aria-hidden>
      <Music2 size={size === "large" ? 24 : 11} strokeWidth={ICON_STROKE} />
    </span>
  );
}

const BAR_COUNT = 4;

/** Decorative bars: they move while a track plays, they do not follow the sound. */
function Bars() {
  return (
    <span className="media-bars" aria-hidden>
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <span key={i} className="media-bars__bar" />
      ))}
    </span>
  );
}

export function MediaBadge({ state, bars }: { state: MediaState; bars: boolean }) {
  return (
    <span className="media-badge">
      <Artwork src={state.artwork} size="small" />
      <span className="media-badge__text">{headline(state)}</span>
      {bars && <Bars />}
    </span>
  );
}

interface ControlProps {
  label: string;
  enabled: boolean;
  action: MediaAction;
  onControl: (action: MediaAction) => void;
  icon: LucideIcon;
  primary?: boolean;
}

function ControlButton({ label, enabled, action, onControl, icon: Icon, primary = false }: ControlProps) {
  const click = (event: MouseEvent) => {
    event.stopPropagation(); // a control click must not collapse the island
    onControl(action);
  };
  return (
    <button
      type="button"
      className={`ui-icon-button media-button${primary ? " media-button--primary" : ""}`}
      aria-label={label}
      title={label}
      disabled={!enabled}
      onClick={click}
    >
      <Icon size={primary ? ICON_LG + 2 : ICON_LG - 2} strokeWidth={ICON_STROKE} fill="currentColor" aria-hidden />
    </button>
  );
}

interface PanelProps {
  state: MediaState;
  now: number;
  onControl: (action: MediaAction) => void;
}

export function MediaPanel({ state, now, onControl }: PanelProps) {
  const position = currentPositionMs(state, now);
  const playing = state.status === "playing";
  const progress = { "--ratio": progressRatio(position, state.durationMs) } as CSSProperties;
  return (
    <div className="media-panel">
      <Artwork src={state.artwork} size="large" />
      <div className="media-panel__body">
        <p className="media-panel__title">{state.title}</p>
        <p className="media-panel__meta">{[state.artist, state.app].filter(Boolean).join(" · ")}</p>
        {state.durationMs > 0 && (
          <div className="media-progress">
            <span>{formatTime(position)}</span>
            <span className="media-progress__track" style={progress}>
              <span className={`media-progress__fill${playing ? " media-progress__fill--running" : ""}`} />
            </span>
            <span>{formatTime(state.durationMs)}</span>
          </div>
        )}
      </div>
      <div className="media-controls">
        <ControlButton label="Précédent" enabled={state.canPrevious} action="previous" onControl={onControl} icon={SkipBack} />
        <ControlButton
          label={playing ? "Pause" : "Lecture"}
          enabled={state.canToggle}
          action="togglePlayPause"
          onControl={onControl}
          icon={playing ? Pause : Play}
          primary
        />
        <ControlButton label="Suivant" enabled={state.canNext} action="next" onControl={onControl} icon={SkipForward} />
      </div>
    </div>
  );
}
