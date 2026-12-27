import { RotateCcw } from "lucide-react";
import type { Field, Section, SettingValue } from "../core/settings/types";
import { ICON_SM, ICON_STROKE } from "../shell/icons";
import { ConfirmButton } from "./ConfirmButton";
import { ChoiceControl, ColorControl, OrderControl, RangeControl, TextControl, ToggleControl } from "./FieldControls";
import { useGlslCheck } from "./useGlslCheck";
import { conditionText, displayValue, groupFields, isDefault, isVisible, type SectionValues } from "./model";

interface SectionProps {
  section: Section;
  values: SectionValues;
  /** While searching, hidden fields are listed too, with the condition that reveals them. */
  searching: boolean;
  onChange: (section: string, key: string, value: SettingValue) => void;
  onReset: (section: string) => void;
}

const WIDE_CHOICE_MIN = 3;

/** Under a shader editor: whether it compiles, and the first error at the user's line. */
function ShaderCheck({ source }: { source: string }) {
  const check = useGlslCheck(source);
  if (check.state === "checking") return null;
  const text = check.state === "ok" ? "Le shader compile." : `Erreur : ${check.message}`;
  return (
    <p className={`st-row__help st-check st-check--${check.state}`} aria-live="polite">
      {text}
    </p>
  );
}

function Control({ section, field, value, onChange }: { section: Section; field: Field; value: SettingValue; onChange: SectionProps["onChange"] }) {
  const id = `${section.id}-${field.key}`;
  const set = (next: SettingValue) => onChange(section.id, field.key, next);
  const common = { id, label: field.label };
  switch (field.kind.type) {
    case "toggle":
      return <ToggleControl {...common} value={value === true} onChange={set} />;
    case "choice":
      return <ChoiceControl {...common} value={String(value)} onChange={set} options={field.kind.options} />;
    case "range":
      return <RangeControl {...common} value={Number(value)} onChange={set} kind={field.kind} />;
    case "color":
      return <ColorControl {...common} value={String(value)} onChange={set} />;
    case "order":
      return <OrderControl {...common} value={Array.isArray(value) ? value : []} onChange={set} options={field.kind.options} />;
    case "text":
      return (
        <>
          <TextControl {...common} value={String(value)} onChange={set} maxChars={field.kind.maxChars} syntax={field.kind.syntax} />
          {field.kind.syntax === "glsl" && <ShaderCheck source={String(value)} />}
        </>
      );
  }
}

function FieldRow({ section, field, values, searching, onChange }: Omit<SectionProps, "onReset"> & { field: Field }) {
  const visible = isVisible(field, values);
  if (!visible && !searching) return null;
  const value = displayValue(field, values);
  const condition = visible ? null : conditionText(section, field);
  // Three options or more (or a list to reorder) do not fit beside the label: the control goes below it.
  const wide = field.kind.type === "order" || field.kind.type === "text" || (field.kind.type === "choice" && field.kind.options.length >= WIDE_CHOICE_MIN);
  return (
    <div className={`st-row${wide ? " st-row--wide" : ""}${visible ? "" : " st-row--inactive"}`}>
      <div className="st-row__text">
        <label className="st-row__label" htmlFor={`${section.id}-${field.key}`}>
          {field.label}
        </label>
        {field.help && <p className="st-row__help">{field.help}</p>}
        {condition && <p className="st-row__help st-row__help--condition">{condition}</p>}
      </div>
      <div className="st-row__control">
        <Control section={section} field={field} value={value} onChange={onChange} />
        <button
          type="button"
          className="st-reset"
          aria-label={`Rétablir « ${field.label} »`}
          title="Valeur par défaut"
          disabled={isDefault(field, value)}
          onClick={() => onChange(section.id, field.key, field.default)}
        >
          <RotateCcw size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function SettingsSection({ section, values, searching, onChange, onReset }: SectionProps) {
  return (
    <section className="st-section" aria-labelledby={`title-${section.id}`}>
      <header className="st-section__header">
        <h2 id={`title-${section.id}`}>{section.label}</h2>
        {!searching && (
          <ConfirmButton label="Rétablir cette section" confirmLabel="Cliquer encore pour confirmer" onConfirm={() => onReset(section.id)} />
        )}
      </header>
      {groupFields(section.fields).map(({ group, fields }) => (
        <div key={group} className="st-group">
          <h3 className="st-group__title">{group}</h3>
          <div className="st-group__rows">
            {fields.map((field) => (
              <FieldRow key={field.key} section={section} field={field} values={values} searching={searching} onChange={onChange} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
