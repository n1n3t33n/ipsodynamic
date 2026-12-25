/** Clock of the overview tab (pure: no React). */

/** Below every other module: the clock is the overview's backdrop, never the news. */
export const CLOCK_PRIORITY = -1;
export const CLOCK_PANEL_HEIGHT = 84;

const pad = (n: number) => String(n).padStart(2, "0");

/** "09:05", 24-hour, like the Windows clock in French. */
export function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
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
