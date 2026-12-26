/** Clock of the overview tab (pure: no React). */

/** Below every other module: the clock is the overview's backdrop, never the news. */
export const CLOCK_PRIORITY = -1;
/** Panel heights: an analog dial or a time with its date, or a lone digital time. */
export const CLOCK_PANEL_HEIGHT = 84;
export const CLOCK_PANEL_TIME_ONLY = 60;

const pad = (n: number) => String(n).padStart(2, "0");

/** "09:05", 24-hour, like the Windows clock in French. */
export function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** ":07", shown smaller after the time when seconds are on. */
export function formatSeconds(date: Date): string {
  return `:${pad(date.getSeconds())}`;
}

/** "Mercredi 25 décembre". */
export function formatDate(date: Date, locale = "fr-FR"): string {
  const text = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(date);
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** Delay until the next minute starts, so the clock flips on time instead of drifting. */
export function msToNextMinute(date: Date): number {
  return 60_000 - (date.getSeconds() * 1000 + date.getMilliseconds());
}

/** Delay until the next second starts. */
export function msToNextSecond(date: Date): number {
  return 1000 - date.getMilliseconds();
}

export interface HandAngles {
  hour: number;
  minute: number;
  second: number;
}

/** Degrees clockwise from twelve; the hour hand creeps with the minutes, like a real clock. */
export function handAngles(date: Date): HandAngles {
  const seconds = date.getSeconds();
  const minutes = date.getMinutes() + seconds / 60;
  const hours = (date.getHours() % 12) + minutes / 60;
  return { hour: hours * 30, minute: minutes * 6, second: seconds * 6 };
}

export type ClockStyle = "digital" | "analog";

/** The panel fits what it shows: a digital time alone needs less room. */
export function clockPanelHeight(style: ClockStyle, showDate: boolean): number {
  return style === "digital" && !showDate ? CLOCK_PANEL_TIME_ONLY : CLOCK_PANEL_HEIGHT;
}

/** Stroke offset of a progress ring of circumference `length` filled to `percent`. */
export function ringOffset(percent: number, length: number): number {
  const filled = Math.min(100, Math.max(0, percent)) / 100;
  return length * (1 - filled);
}
