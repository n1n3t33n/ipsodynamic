import type { Field, Section, SettingValue } from "../core/settings/types";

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

export function isDefault(field: Field, value: unknown): boolean {
  return value === field.default;
}

/** The value to display: the stored one if it has the field's type, else the default. */
export function displayValue(field: Field, values: SectionValues): SettingValue {
  const value = values[field.key];
  return typeof value === typeof field.default ? (value as SettingValue) : field.default;
}
