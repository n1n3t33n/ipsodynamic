import type { ChangeEvent, CSSProperties } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { motion } from "motion/react";
import type { ChoiceOption, FieldKind, SettingValue } from "../core/settings/types";
import { ICON_SM, ICON_STROKE } from "../shell/icons";
import { formatRange, moveItem } from "./model";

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

/** Free text; code is edited in a monospace box, saved as you type (Rust checks the length). */
export function TextControl({ id, label, value, onChange, maxChars, syntax }: ControlProps<string> & { maxChars: number; syntax: TextSyntax }) {
  const code = syntax !== "plain";
  const change = (e: ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => onChange(e.target.value.slice(0, maxChars));
  if (!code) return <input id={id} className="st-text" aria-label={label} value={value} maxLength={maxChars} onChange={change} />;
  return (
    <textarea
      id={id}
      className="st-text st-text--code"
      aria-label={label}
      value={value}
      maxLength={maxChars}
      spellCheck={false}
      rows={10}
      onChange={change}
    />
  );
}

type TextSyntax = Extract<FieldKind, { type: "text" }>["syntax"];

export function ColorControl({ id, label, value, onChange }: ControlProps<string>) {
  return (
    <label className="st-color">
      <input id={id} type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="st-color__hex">{value.toUpperCase()}</span>
    </label>
  );
}

/** An ordered list: each row moves up or down with its buttons (keyboard and mouse alike). */
export function OrderControl({ id, label, value, onChange, options }: ControlProps<string[]> & { options: ChoiceOption[] }) {
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  return (
    <ol id={id} className="st-order" aria-label={label}>
      {value.map((item, index) => (
        <motion.li key={item} layout="position" className="st-order__item" transition={{ type: "spring", visualDuration: 0.25, bounce: 0.1 }}>
          <span className="st-order__rank" aria-hidden>
            {index + 1}
          </span>
          <span className="st-order__label">{labelOf(item)}</span>
          <button
            type="button"
            className="st-order__move"
            aria-label={`Monter « ${labelOf(item)} »`}
            disabled={index === 0}
            onClick={() => onChange(moveItem(value, index, -1))}
          >
            <ChevronUp size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
          </button>
          <button
            type="button"
            className="st-order__move"
            aria-label={`Descendre « ${labelOf(item)} »`}
            disabled={index === value.length - 1}
            onClick={() => onChange(moveItem(value, index, 1))}
          >
            <ChevronDown size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
          </button>
        </motion.li>
      ))}
    </ol>
  );
}
