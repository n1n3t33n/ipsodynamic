import { describe, expect, it } from "vitest";
import type { Field, Section } from "../core/settings/types";
import {
  completeOrder,
  conditionText,
  displayValue,
  filterSections,
  formatRange,
  groupFields,
  isDefault,
  isVisible,
  moveItem,
  normalize,
} from "./model";

const material: Field = {
  key: "material",
  label: "Matière",
  group: "Matière",
  kind: { type: "choice", options: [{ value: "graphite", label: "Graphite" }, { value: "glass", label: "Verre" }] },
  default: "graphite",
};
const tint: Field = {
  key: "glassTint",
  label: "Densité du verre",
  group: "Matière",
  kind: { type: "range", min: 80, max: 98, step: 1, unit: "%" },
  default: 90,
  visibleWhen: { key: "material", equals: "glass" },
};
const font: Field = { key: "font", label: "Police", group: "Texte", kind: { type: "toggle" }, default: true, help: "Inter ou système" };
const appearance: Section = { id: "appearance", label: "Apparence", icon: "palette", fields: [material, tint, font] };
const behavior: Section = { id: "behavior", label: "Comportement", icon: "x", fields: [{ ...font, key: "openOnHover", label: "Ouvrir au survol", help: undefined, group: "Ouverture" }] };

describe("settings model", () => {
  it("shows conditional fields only when their condition holds", () => {
    expect(isVisible(tint, { material: "graphite" })).toBe(false);
    expect(isVisible(tint, { material: "glass" })).toBe(true);
    expect(isVisible(material, {})).toBe(true);
  });

  it("groups fields in order", () => {
    expect(groupFields(appearance.fields).map((g) => [g.group, g.fields.length])).toEqual([["Matière", 2], ["Texte", 1]]);
  });

  it("searches without accents, by section, label, help or group", () => {
    expect(normalize(" Densité ")).toBe("densite");
    expect(filterSections([appearance, behavior], "densite")[0].fields).toEqual([tint]);
    expect(filterSections([appearance, behavior], "comport")[0].id).toBe("behavior");
    expect(filterSections([appearance, behavior], "systeme")[0].fields).toEqual([font]);
    expect(filterSections([appearance, behavior], "zzz")).toEqual([]);
    expect(filterSections([appearance, behavior], "")).toHaveLength(2);
  });

  it("explains why a field is hidden", () => {
    expect(conditionText(appearance, tint)).toBe("Visible avec Matière : Verre");
    expect(conditionText(appearance, material)).toBeNull();
  });

  it("formats ranges in French with the step's precision", () => {
    expect(formatRange(0.42, 0.02, "s")).toBe("0,42 s");
    expect(formatRange(90, 1, "%")).toBe("90 %");
    expect(formatRange(1.5, 0.25, "s")).toBe("1,50 s");
    expect(formatRange(0.2, 0.02, "")).toBe("0,20");
  });

  it("falls back to the default when a value has the wrong type", () => {
    expect(displayValue(tint, { glassTint: "x" })).toBe(90);
    expect(displayValue(tint, { glassTint: 85 })).toBe(85);
  });
});

describe("ordered lists", () => {
  const options = [
    { value: "a", label: "A" },
    { value: "b", label: "B" },
    { value: "c", label: "C" },
  ];
  const order: Field = { key: "order", label: "Ordre", group: "Ordre", kind: { type: "order", options }, default: ["a", "b", "c"] };

  it("keeps known options once and appends the missing ones", () => {
    expect(completeOrder(["c", "a", "c", "zzz"], options)).toEqual(["c", "a", "b"]);
    expect(completeOrder("oops", options)).toEqual(["a", "b", "c"]);
  });

  it("moves an item within bounds and returns a copy", () => {
    const list = ["a", "b", "c"];
    expect(moveItem(list, 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveItem(list, 0, -1)).toEqual(["a", "b", "c"]);
    expect(list).toEqual(["a", "b", "c"]);
  });

  it("compares lists by content for the reset button", () => {
    expect(isDefault(order, ["a", "b", "c"])).toBe(true);
    expect(isDefault(order, ["b", "a", "c"])).toBe(false);
  });

  it("displays a complete order even from a partial saved value", () => {
    expect(displayValue(order, { order: ["b"] })).toEqual(["b", "a", "c"]);
  });
});
