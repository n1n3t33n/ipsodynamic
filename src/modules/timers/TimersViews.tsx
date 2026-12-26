import type { MouseEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BellRing, Hourglass, Minus, Pause, Play, Plus, RotateCcw, Timer as TimerIcon, X } from "lucide-react";
import { ICON_SM, ICON_STROKE } from "../../shell/icons";
import {
  alertText,
  formatCountdown,
  formatStopwatch,
  isRunning,
  PRESET_MINUTES,
  progress,
  remainingMs,
  stopwatchElapsed,
  type Timer,
  type TimersView,
} from "./timers";
import { useDisplayNow, type TimerAlert, type TimersController } from "./useTimers";
import "./timers.css";

const STOPWATCH_FRAME_MS = 100;
const RING_RADIUS = 17;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const LIST_SPRING = { type: "spring", visualDuration: 0.3, bounce: 0.15 } as const;
const VIEW_SWAP = { duration: 0.18, ease: [0.23, 1, 0.32, 1] } as const;
const iconProps = { size: ICON_SM, strokeWidth: ICON_STROKE, "aria-hidden": true } as const;
const VIEWS: readonly { id: TimersView; label: string }[] = [
  { id: "timers", label: "Minuteur" },
  { id: "stopwatch", label: "Chrono" },
];

const stop = (event: MouseEvent) => event.stopPropagation(); // clicks must not close the island

/** Closed island: the countdown that ends first, or the alert of one that just ended. */
export function TimersBadge({ alert, timer, now }: { alert: TimerAlert | null; timer: Timer | undefined; now: number }) {
  if (alert) {
    return (
      <span className="timers-badge timers-badge--alert" role="status">
        <BellRing size={ICON_SM} strokeWidth={2} aria-hidden className="timers-badge__bell" />
        <span className="timers-badge__text">{alertText(alert.label, alert.phase)}</span>
      </span>
    );
  }
  if (!timer) return null;
  return (
    <span className="timers-badge">
      <ProgressRing value={progress(timer, now)} size={16} phase={timer.phase} />
      <span className="timers-badge__time">{formatCountdown(remainingMs(timer, now))}</span>
    </span>
  );
}

function ProgressRing({ value, size, phase }: { value: number; size: number; phase?: Timer["phase"] }) {
  return (
    <svg className={`timers-ring${phase ? ` timers-ring--${phase}` : ""}`} width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <circle className="timers-ring__track" cx="20" cy="20" r={RING_RADIUS} />
      <circle
        className="timers-ring__fill"
        cx="20"
        cy="20"
        r={RING_RADIUS}
        strokeDasharray={RING_LENGTH}
        strokeDashoffset={RING_LENGTH * value}
      />
    </svg>
  );
}

/** The "Minuteurs" page: countdowns or the stopwatch. */
export function TimersPanel({ timers }: { timers: TimersController }) {
  return (
    <div className="timers" onClick={stop}>
      <div className="timers__header">
        <div className="timers-switch" role="tablist" aria-label="Minuteur ou chronomètre">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={timers.view === v.id}
              className={`timers-switch__item${timers.view === v.id ? " timers-switch__item--on" : ""}`}
              onClick={() => timers.setView(v.id)}
            >
              {timers.view === v.id && <motion.span layoutId="timers-switch" className="timers-switch__thumb" transition={VIEW_SWAP} />}
              <span className="timers-switch__label">{v.label}</span>
            </button>
          ))}
        </div>
        {timers.alert && (
          <button type="button" className="timers__alert" onClick={timers.dismissAlert}>
            <BellRing {...iconProps} /> {alertText(timers.alert.label, timers.alert.phase)}
          </button>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={timers.view}
          className="timers__body"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={VIEW_SWAP}
        >
          {timers.view === "timers" ? <Countdowns timers={timers} /> : <StopwatchView timers={timers} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Countdowns({ timers }: { timers: TimersController }) {
  return (
    <>
      <div className="timers-controls">
        <button type="button" className="timers-chip timers-chip--pomodoro" onClick={timers.startPomodoro} title="Travail puis pause" aria-label="Pomodoro : travail puis pause">
          <Hourglass {...iconProps} />
          <span className="timers-chip__text">Pomodoro</span>
        </button>
        {PRESET_MINUTES.map((m) => (
          <button key={m} type="button" className="timers-chip" onClick={() => timers.start(m)} aria-label={`Minuteur de ${m} minutes`}>
            {m}
            <span className="timers-chip__unit"> min</span>
          </button>
        ))}
        <span className="timers-stepper">
          <button type="button" className="timers-stepper__btn" onClick={() => timers.stepCustom(-1)} aria-label="Moins de minutes">
            <Minus size={12} strokeWidth={2.2} aria-hidden />
          </button>
          <span className="timers-stepper__value" aria-live="polite">
            {timers.customMinutes} min
          </span>
          <button type="button" className="timers-stepper__btn" onClick={() => timers.stepCustom(1)} aria-label="Plus de minutes">
            <Plus size={12} strokeWidth={2.2} aria-hidden />
          </button>
          <button
            type="button"
            className="timers-stepper__go"
            onClick={() => timers.start(timers.customMinutes)}
            aria-label={`Lancer ${timers.customMinutes} minutes`}
          >
            <Play size={12} strokeWidth={2.2} fill="currentColor" aria-hidden />
          </button>
        </span>
      </div>
      {timers.timers.length > 0 && (
        <ul className="timers-list" onWheel={(e) => e.stopPropagation()}>
          <AnimatePresence initial={false}>
            {timers.timers.map((t) => (
              <TimerCard key={t.id} timer={t} now={timers.now} timers={timers} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </>
  );
}

function TimerCard({ timer, now, timers }: { timer: Timer; now: number; timers: TimersController }) {
  const running = isRunning(timer);
  const state = timer.finished ? " timers-card--done" : running ? "" : " timers-card--paused";
  return (
    <motion.li
      layout
      className={`timers-card${state}`}
      initial={{ opacity: 0, y: -8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={LIST_SPRING}
    >
      <ProgressRing value={progress(timer, now)} size={34} phase={timer.phase} />
      <span className="timers-card__text">
        <span className="timers-card__time">{timer.finished ? "Terminé" : formatCountdown(remainingMs(timer, now))}</span>
        <span className="timers-card__label">
          {timer.label}
          {timer.phase && <span className={`timers-phase timers-phase--${timer.phase}`}>{timer.phase === "work" ? "Pomodoro" : "Pause"}</span>}
        </span>
      </span>
      <span className="timers-card__actions">
        <button type="button" className="timers-act timers-act--text" onClick={() => timers.extend(timer.id)} title="Une minute de plus">
          +1
        </button>
        {!timer.finished && (
          <button type="button" className="timers-act" onClick={() => timers.toggle(timer.id)} aria-label={running ? "Mettre en pause" : "Reprendre"}>
            {running ? <Pause size={13} strokeWidth={2} fill="currentColor" aria-hidden /> : <Play size={13} strokeWidth={2} fill="currentColor" aria-hidden />}
          </button>
        )}
        <button type="button" className="timers-act" onClick={() => timers.reset(timer.id)} aria-label="Remettre à zéro">
          <RotateCcw size={13} strokeWidth={ICON_STROKE} aria-hidden />
        </button>
        <button type="button" className="timers-act timers-act--remove" onClick={() => timers.remove(timer.id)} aria-label="Supprimer">
          <X size={13} strokeWidth={ICON_STROKE} aria-hidden />
        </button>
      </span>
    </motion.li>
  );
}

function StopwatchView({ timers }: { timers: TimersController }) {
  const running = timers.stopwatch.startedAt !== null;
  const now = useDisplayNow(running, STOPWATCH_FRAME_MS, timers.now);
  const elapsed = stopwatchElapsed(timers.stopwatch, Math.max(now, timers.now));
  return (
    <div className="timers-watch">
      <TimerIcon size={18} strokeWidth={ICON_STROKE} aria-hidden className="timers-watch__icon" />
      <span className="timers-watch__time" role="timer">
        {formatStopwatch(elapsed)}
      </span>
      <span className="timers-watch__actions">
        <button type="button" className="timers-round" onClick={timers.resetStopwatch} disabled={elapsed === 0} aria-label="Remettre à zéro">
          <RotateCcw size={15} strokeWidth={ICON_STROKE} aria-hidden />
        </button>
        <button type="button" className="timers-round timers-round--main" onClick={timers.toggleStopwatch} aria-label={running ? "Pause" : "Démarrer"}>
          {running ? <Pause size={16} strokeWidth={2} fill="currentColor" aria-hidden /> : <Play size={16} strokeWidth={2} fill="currentColor" aria-hidden />}
        </button>
      </span>
    </div>
  );
}
