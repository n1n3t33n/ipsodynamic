import { describe, expect, it } from "vitest";
import { COLUMNS, errorMessage, shortcutsPanelHeight, targetKey } from "./shortcuts";

describe("shortcuts panel", () => {
  it("grows one row per group of projects", () => {
    expect(shortcutsPanelHeight(0)).toBeLessThan(shortcutsPanelHeight(1));
    expect(shortcutsPanelHeight(COLUMNS)).toBe(shortcutsPanelHeight(1));
    expect(shortcutsPanelHeight(COLUMNS + 1)).toBeGreaterThan(shortcutsPanelHeight(COLUMNS));
  });

  it("keys each button by what it opens", () => {
    expect(targetKey({ kind: "project", id: 3 })).toBe("project:3");
    expect(targetKey({ kind: "terminal" })).toBe("terminal");
  });

  it("explains failures in French", () => {
    expect(errorMessage("VS Code introuvable")).toBe("Impossible d'ouvrir : VS Code introuvable");
    expect(errorMessage(new Error("x"))).toBe("Impossible d'ouvrir : x");
    expect(errorMessage(42)).toBe("Impossible d'ouvrir");
  });
});
