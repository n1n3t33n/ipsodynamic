import type { ChangeEvent, CSSProperties } from "react";
import { motion } from "motion/react";
import type { ChoiceOption, FieldKind, SettingValue } from "../core/settings/types";
import { formatRange } from "./model";

/** Display only: one control per kind of setting. Saving is the controller's job. */
interface ControlProps<T extends SettingValue> {
  id: string;
  label: string;
  value: T;
  onChange: (value: T) => void;
}

export function ToggleControl({ id, label, value, onChange }: ControlProps<boolean>) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      className="st-switch"
      onClick={() => onChange(!value)}
    >
      <span className="st-switch__knob" />
    </button>
  );
}

/** Up to SEGMENTED_MAX options: a segmented control; more: wrapping chips. Both are radio groups. */
const SEGMENTED_MAX = 4;

export function ChoiceControl({ id, label, value, onChange, options }: ControlProps<string> & { options: ChoiceOption[] }) {
  const segmented = options.length <= SEGMENTED_MAX;
  return (
    <div role="radiogroup" aria-label={label} className={segmented ? "st-segmented" : "st-chips"}>
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <label key={option.value} className={`st-option${checked ? " st-option--on" : ""}`} data-value={option.value}>
            <input type="radio" name={id} value={option.value} checked={checked} onChange={() => onChange(option.value)} />
            {segmented && checked && <motion.span layoutId={`${id}-pill`} className="st-option__pill" transition={{ type: "spring", visualDuration: 0.25, bounce: 0.15 }} />}
            <span className="st-option__label">{option.label}</span>
          </label>
        );
      })}
    </div>
  );
}

type RangeKind = Extract<FieldKind, { type: "range" }>;

export function RangeControl({ id, label, value, onChange, kind }: ControlProps<number> & { kind: RangeKind }) {
  const ratio = (value - kind.min) / (kind.max - kind.min);
  const input = (event: ChangeEvent<HTMLInputElement>) => onChange(Number(event.target.value));
  return (
    <div className="st-range">
      <input
        id={id}
        type="range"
        aria-label={label}
        min={kind.min}
        max={kind.max}
        step={kind.step}
        value={value}
        onChange={input}
        style={{ "--ratio": ratio } as CSSProperties}
      />
      <output htmlFor={id} className="st-range__value">
        {formatRange(value, kind.step, kind.unit)}
      </output>
    </div>
  );
}

export function ColorControl({ id, label, value, onChange }: ControlProps<string>) {
  return (
    <label className="st-color">
      <input id={id} type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="st-color__hex">{value.toUpperCase()}</span>
    </label>
  );
}
