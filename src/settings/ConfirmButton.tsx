import { useEffect, useState } from "react";

const CONFIRM_WINDOW_MS = 3000;

/** A link-style button that asks for a second click before acting. */
export function ConfirmButton({ label, confirmLabel, onConfirm, className }: { label: string; confirmLabel: string; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), CONFIRM_WINDOW_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);
  const click = () => {
    if (!armed) return setArmed(true);
    setArmed(false);
    onConfirm();
  };
  return (
    <button type="button" className={`st-link${armed ? " st-link--armed" : ""} ${className ?? ""}`} onClick={click} aria-live="polite">
      {armed ? confirmLabel : label}
    </button>
  );
}
