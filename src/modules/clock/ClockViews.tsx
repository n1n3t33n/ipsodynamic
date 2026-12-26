import { formatDate, formatTime } from "./clock";
import "./clock.css";

/** Display only: the time in the closed island. */
export function ClockBadge({ now }: { now: Date }) {
  return (
    <time className="clock-badge" dateTime={now.toISOString()}>
      {formatTime(now)}
    </time>
  );
}

/** Display only: the overview's time and date. */
export function ClockPanel({ now }: { now: Date }) {
  return (
    <div className="clock">
      <time className="clock__time" dateTime={now.toISOString()}>
        {formatTime(now)}
      </time>
      <p className="clock__date">{formatDate(now)}</p>
    </div>
  );
}
