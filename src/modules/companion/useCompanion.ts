import { useCallback, useEffect, useState } from "react";
import { signalsOf, type IslandContent } from "../../shell/contents";
import { moodFor, PET_MS, type Mood } from "./mood";

const HOUR_CHECK_MS = 60_000;

/** Controller: the companion's mood from the island's contents; hovering the island pats it. */
export function useCompanion(contents: readonly IslandContent[], hovered: boolean): { mood: Mood; pet: () => void } {
  const [pettedAt, setPettedAt] = useState<number | null>(null);
  const [hour, setHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const timer = window.setInterval(() => setHour(new Date().getHours()), HOUR_CHECK_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (pettedAt === null) return;
    const timer = window.setTimeout(() => setPettedAt(null), PET_MS);
    return () => window.clearTimeout(timer);
  }, [pettedAt]);

  const pet = useCallback(() => setPettedAt(Date.now()), []);
  useEffect(() => {
    if (hovered) pet();
  }, [hovered, pet]);
  return { mood: moodFor({ signals: signalsOf(contents), petted: pettedAt !== null, hour }), pet };
}
