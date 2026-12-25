import { useEffect, useState } from "react";
import { msToNextMinute } from "./clock";

/** Controller: the current time, refreshed at the start of every minute. */
export function useClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), msToNextMinute(now));
    return () => window.clearTimeout(timer);
  }, [now]);
  return now;
}
