/** Mirrors `core::preferences::schema` (Rust). */
export interface ChoiceOption {
  value: string;
  label: string;
}

export type FieldKind =
  | { type: "toggle" }
  | { type: "choice"; options: ChoiceOption[] }
  | { type: "range"; min: number; max: number; step: number; unit: string }
  | { type: "color" }
  | { type: "order"; options: ChoiceOption[] }
  /** Code (glsl, javascript) is edited on several lines in a monospace box. */
  | { type: "text"; maxChars: number; syntax: "plain" | "glsl" | "javascript" };

export type SettingValue = boolean | number | string | string[];

export interface Field {
  key: string;
  label: string;
  help?: string;
  group: string;
  kind: FieldKind;
  default: SettingValue;
  visibleWhen?: { key: string; equals: SettingValue };
}

export interface Section {
  id: string;
  label: string;
  icon: string;
  fields: Field[];
}

/** Section id → field key → effective value (mirrors `core::preferences::Values`). */
export type SettingsValues = Record<string, Record<string, unknown>>;
