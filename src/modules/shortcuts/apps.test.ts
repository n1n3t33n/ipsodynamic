import { describe, expect, it } from "vitest";
import { appsPanelHeight, DEFAULT_LAYOUT, errorMessage, keyboardShift, monogram, moveId, nearestSlot, tileHue } from "./apps";

describe("apps panel height", () => {
  it("grows one row per group of six tiles, up to three rows", () => {
    expect(appsPanelHeight(1, "grid")).toBe(appsPanelHeight(DEFAULT_LAYOUT.columns, "grid"));
    expect(appsPanelHeight(DEFAULT_LAYOUT.columns + 1, "grid")).toBeGreaterThan(appsPanelHeight(DEFAULT_LAYOUT.columns, "grid"));
    expect(appsPanelHeight(DEFAULT_LAYOUT.columns * 5, "grid")).toBe(appsPanelHeight(DEFAULT_LAYOUT.columns * 3, "grid"));
  });

  it("keeps room for the empty state and the add view", () => {
    expect(appsPanelHeight(0, "grid")).toBeGreaterThan(0);
    expect(appsPanelHeight(0, "add")).toBe(appsPanelHeight(12, "add"));
  });
});

describe("moveId", () => {
  const ids = ["a", "b", "c", "d"];

  it("moves an id to a new index without touching the input", () => {
    expect(moveId(ids, "a", 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveId(ids, "d", 0)).toEqual(["d", "a", "b", "c"]);
    expect(ids).toEqual(["a", "b", "c", "d"]);
  });

  it("clamps the index and ignores unknown ids", () => {
    expect(moveId(ids, "b", -4)).toEqual(["b", "a", "c", "d"]);
    expect(moveId(ids, "b", 99)).toEqual(["a", "c", "d", "b"]);
    expect(moveId(ids, "z", 1)).toEqual(ids);
  });
});

describe("nearestSlot", () => {
  it("picks the closest centre", () => {
    const centers = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 0, y: 60 }];
    expect(nearestSlot(centers, 40, 4)).toBe(1);
    expect(nearestSlot(centers, 4, 50)).toBe(2);
    expect(nearestSlot([], 1, 1)).toBe(-1);
  });
});

describe("keyboardShift", () => {
  it("moves sideways or by a row with Alt + arrows only", () => {
    expect(keyboardShift("ArrowLeft", true)).toBe(-1);
    expect(keyboardShift("ArrowDown", true)).toBe(DEFAULT_LAYOUT.columns);
    expect(keyboardShift("ArrowUp", true)).toBe(-DEFAULT_LAYOUT.columns);
    expect(keyboardShift("ArrowLeft", false)).toBeNull();
    expect(keyboardShift("Enter", true)).toBeNull();
  });
});

describe("tile looks", () => {
  it("uses the initials of the first two words", () => {
    expect(monogram("Google Docs")).toBe("GD");
    expect(monogram("figma")).toBe("F");
    expect(monogram("my-app.exe")).toBe("MA");
    expect(monogram("   ")).toBe("?");
  });

  it("gives the built-in tiles their own hue and others a stable one", () => {
    expect(tileHue("tool:vscode", "VS Code")).toBe(222);
    expect(tileHue("https://x.dev", "Docs")).toBe(tileHue("https://y.dev", "docs"));
    const hue = tileHue("https://x.dev", "Notion");
    expect(hue).toBeGreaterThanOrEqual(0);
    expect(hue).toBeLessThan(360);
  });
});

describe("errorMessage", () => {
  it("explains failures in French", () => {
    expect(errorMessage("fichier introuvable")).toBe("Impossible d'ouvrir : fichier introuvable");
    expect(errorMessage(new Error("x"), "Pas épinglé")).toBe("Pas épinglé : x");
    expect(errorMessage(42)).toBe("Impossible d'ouvrir");
  });
});

describe("grid layout", () => {
  it("is shorter without the names and follows the column count", () => {
    const bare = { columns: 6, showLabels: false };
    expect(appsPanelHeight(6, "grid", bare)).toBeLessThan(appsPanelHeight(6, "grid", DEFAULT_LAYOUT));
    expect(appsPanelHeight(8, "grid", { columns: 8, showLabels: true })).toBe(appsPanelHeight(6, "grid", DEFAULT_LAYOUT));
    expect(keyboardShift("ArrowDown", true, 8)).toBe(8);
  });
});
