import type { CSSProperties } from "react";
import { formatTime } from "./progress";
import type { BarStyle } from "./settings";
import { useSeekBar } from "./useSeekBar";
import "./seek.css";

const BAR_COUNT = 40;
const SEGMENT_COUNT = 28;

/** Fixed heights (0.3-1) so the bars look like a waveform without measuring any sound. */
const BAR_HEIGHTS = Array.from({ length: BAR_COUNT }, (_, i) => 0.3 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.45)));

/** One wave period is 24 units wide; the path covers twice the bar so it can slide. */
const WAVE_PATH = Array.from({ length: 41 }, (_, i) => `${i === 0 ? "M" : "L"}${i * 6},${(5 + 3 * Math.sin((i * Math.PI) / 2)).toFixed(2)}`).join(" ");

function Pattern({ style, played }: { style: BarStyle; played: boolean }) {
  switch (style) {
    case "glow":
      return <span className="seek__line" />;
    case "wave":
      return played ? (
        <svg className="seek__wave" viewBox="0 0 240 10" preserveAspectRatio="none" aria-hidden>
          <path d={WAVE_PATH} />
        </svg>
      ) : (
        <span className="seek__line seek__line--thin" />
      );
    case "bars":
      return (
        <span className="seek__bars">
          {BAR_HEIGHTS.map((h, i) => (
            <span key={i} style={{ "--h": h, "--i": i } as CSSProperties} />
          ))}
        </span>
      );
    case "segments":
      return (
        <span className="seek__segments">
          {Array.from({ length: SEGMENT_COUNT }, (_, i) => (
            <span key={i} />
          ))}
        </span>
      );
  }
}

interface Props {
  positionMs: number;
  durationMs: number;
  playing: boolean;
  canSeek: boolean;
  style: BarStyle;
  onSeek: (ms: number) => void;
}

/** Elapsed time, the bar (press or drag to move in the track) and the length. */
export function SeekBar({ positionMs, durationMs, playing, canSeek, style, onSeek }: Props) {
  const bar = useSeekBar(positionMs, durationMs, canSeek, onSeek);
  const classes = ["seek", `seek--${style}`, bar.dragging && "seek--dragging", playing && !bar.dragging && "seek--running", canSeek && "seek--enabled"];
  return (
    <div className={classes.filter(Boolean).join(" ")} style={{ "--ratio": bar.ratio } as CSSProperties}>
      <span className="seek__time">{formatTime(bar.shownMs)}</span>
      <div
        ref={bar.trackRef}
        className="seek__track"
        role="slider"
        tabIndex={canSeek ? 0 : -1}
        aria-label="Position dans le morceau"
        aria-valuemin={0}
        aria-valuemax={Math.round(durationMs / 1000)}
        aria-valuenow={Math.round(bar.shownMs / 1000)}
        aria-valuetext={`${formatTime(bar.shownMs)} sur ${formatTime(durationMs)}`}
        aria-disabled={!canSeek}
        {...bar.handlers}
      >
        <span className="seek__layer seek__layer--base">
          <Pattern style={style} played={false} />
        </span>
        <span className="seek__layer seek__layer--played">
          <span className="seek__reveal">
            <Pattern style={style} played />
          </span>
        </span>
        <span className="seek__thumb-rail" aria-hidden>
          <span className="seek__thumb" />
        </span>
      </div>
      <span className="seek__time">{formatTime(durationMs)}</span>
    </div>
  );
}
