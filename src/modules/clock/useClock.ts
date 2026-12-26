import { useEffect, useState } from "react";
import { msToNextMinute, msToNextSecond } from "./clock";

/** Controller: the current time, refreshed at the start of every minute (or second). */
export function useClock(everySecond = false): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const delay = everySecond ? msToNextSecond(now) : msToNextMinute(now);
    const timer = window.setTimeout(() => setNow(new Date()), delay);
    return () => window.clearTimeout(timer);
  }, [now, everySecond]);
  return now;
}
