import type { AmbientSignal } from "../../shell/contents";

/** What the companion is doing; each mood has its own animation. */
export type Mood = "happy" | "alarm" | "dance" | "focus" | "sleepy" | "idle";

export type CharacterId = "pip" | "nimbus" | "bolt";
export const CHARACTER_IDS: readonly CharacterId[] = ["pip", "nimbus", "bolt"];

/** How long the companion stays happy after a pat. */
export const PET_MS = 2500;
const NIGHT_START_HOUR = 23;
const NIGHT_END_HOUR = 6;

export interface MoodInputs {
  signals: readonly AmbientSignal[];
  /** A pat in the last PET_MS. */
  petted: boolean;
  hour: number;
}

/** A pat wins, then an alert, then music, then a running timer; late at night it dozes. */
export function moodFor({ signals, petted, hour }: MoodInputs): Mood {
  if (petted) return "happy";
  if (signals.includes("alert")) return "alarm";
  if (signals.includes("music")) return "dance";
  if (signals.includes("timer")) return "focus";
  if (hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR) return "sleepy";
  return "idle";
}

/** Spoken for screen readers. */
export const MOOD_LABEL: Record<Mood, string> = {
  happy: "content",
  alarm: "inquiet",
  dance: "danse sur la musique",
  focus: "concentré sur le minuteur",
  sleepy: "somnole",
  idle: "tranquille",
};
