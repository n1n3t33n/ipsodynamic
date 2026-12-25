import type { ChoiceOption, Field, Section, SettingValue } from "../core/settings/types";

/** Pure helpers of the settings window (no React, no IPC). */

export type SectionValues = Record<string, unknown>;

/** A field with a condition shows only while the other field has the given value. */
export function isVisible(field: Field, values: SectionValues): boolean {
  return !field.visibleWhen || values[field.visibleWhen.key] === field.visibleWhen.equals;
}

/** Fields grouped by sub-heading, keeping the catalogue order. */
export function groupFields(fields: readonly Field[]): { group: string; fields: Field[] }[] {
  const groups: { group: string; fields: Field[] }[] = [];
  for (const field of fields) {
    const last = groups[groups.length - 1];
    if (last && last.group === field.group) last.fields.push(field);
    else groups.push({ group: field.group, fields: [field] });
  }
  return groups;
}

/** Lower case, no accents: "Densité" matches "densite". */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/** Sections whose name matches keep all their fields; otherwise only the matching fields. */
export function filterSections(schema: readonly Section[], query: string): Section[] {
  const q = normalize(query);
  if (!q) return [...schema];
  const matches = (text: string | undefined) => text !== undefined && normalize(text).includes(q);
  return schema
    .map((section) =>
      matches(section.label)
        ? section
        : { ...section, fields: section.fields.filter((f) => matches(f.label) || matches(f.help) || matches(f.group)) },
    )
    .filter((section) => section.fields.length > 0);
}

/** "Visible avec Matière : Verre", for a hidden field shown by a search. */
export function conditionText(section: Section, field: Field): string | null {
  const condition = field.visibleWhen;
  if (!condition) return null;
  const parent = section.fields.find((f) => f.key === condition.key);
  if (!parent) return null;
  const option = parent.kind.type === "choice" ? parent.kind.options.find((o) => o.value === condition.equals) : undefined;
  const value = option?.label ?? String(condition.equals);
  return `Visible avec ${parent.label} : ${value}`;
}

function decimals(step: number): number {
  const text = String(step);
  return text.includes(".") ? text.length - text.indexOf(".") - 1 : 0;
}

/** "0,42 s", "90 %", "196 px": French number format, precision of the step. */
export function formatRange(value: number, step: number, unit: string): string {
  const digits = decimals(step);
  const number = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  return unit ? `${number} ${unit}` : number;
}

const sameList = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export function isDefault(field: Field, value: unknown): boolean {
  if (Array.isArray(value) && Array.isArray(field.default)) return sameList(value, field.default);
  return value === field.default;
}

/**
 * Known options in the given order, each once, then the missing ones in catalogue order
 * (same rule as Rust, so the list always shows every option).
 */
export function completeOrder(value: unknown, options: readonly ChoiceOption[]): string[] {
  const known = new Set(options.map((o) => o.value));
  const given = Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && known.has(v)) : [];
  const unique = [...new Set(given)];
  return [...unique, ...options.map((o) => o.value).filter((v) => !unique.includes(v))];
}

/** A copy of the list with the item at `index` moved by `delta` places (stays in bounds). */
export function moveItem<T>(list: readonly T[], index: number, delta: number): T[] {
  const target = Math.min(list.length - 1, Math.max(0, index + delta));
  if (target === index || index < 0 || index >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

/** The value to display: the stored one if it has the field's type, else the default. */
export function displayValue(field: Field, values: SectionValues): SettingValue {
  const value = values[field.key];
  if (field.kind.type === "order") return completeOrder(value ?? field.default, field.kind.options);
  return typeof value === typeof field.default ? (value as SettingValue) : field.default;
}
