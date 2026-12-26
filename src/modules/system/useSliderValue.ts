import { useCallback, useEffect, useRef, useState } from "react";

/** Sends at most this often while the thumb moves (Windows applies each one). */
const SEND_EVERY_MS = 60;
/** After release, keep showing the chosen value while Windows catches up. */
const HOLD_MS = 1200;

export interface SliderValue {
  value: number;
  change: (value: number) => void;
}

/**
 * Controller of a slider bound to a system value: it follows the user's hand at once, sends
 * throttled updates, and returns to the value Windows reports once it has caught up.
 */
export function useSliderValue(remote: number, send: (value: number) => void): SliderValue {
  const [draft, setDraft] = useState<number | null>(null);
  const lastSent = useRef(0);
  const trailing = useRef<number | null>(null);
  const hold = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (trailing.current !== null) window.clearTimeout(trailing.current);
      if (hold.current !== null) window.clearTimeout(hold.current);
    },
    [],
  );

  const change = useCallback(
    (value: number) => {
      setDraft(value);
      if (trailing.current !== null) window.clearTimeout(trailing.current);
      if (hold.current !== null) window.clearTimeout(hold.current);
      const wait = SEND_EVERY_MS - (Date.now() - lastSent.current);
      const fire = () => {
        lastSent.current = Date.now();
        trailing.current = null;
        send(value);
        hold.current = window.setTimeout(() => setDraft(null), HOLD_MS);
      };
      if (wait <= 0) fire();
      else trailing.current = window.setTimeout(fire, wait);
    },
    [send],
  );

  return { value: draft ?? remote, change };
}
