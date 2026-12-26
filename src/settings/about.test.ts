import { describe, expect, it } from "vitest";
import { shortcutGuide, statusLines } from "./about";

describe("shortcutGuide", () => {
  it("describes the default gestures", () => {
    const lines = shortcutGuide({});
    expect(lines.find((l) => l.keys === "Clic sur l'île fermée")?.action).toBe("ouvre l'île");
    expect(lines.find((l) => l.keys === "Balayage horizontal")?.action).toBe("change d'onglet");
    expect(lines.some((l) => l.keys === "Échap")).toBe(true);
    expect(lines.some((l) => l.keys === "Double-clic")).toBe(false);
  });

  it("follows the chosen settings", () => {
    const lines = shortcutGuide({ behavior: { clickAction: "playPause", swipeAction: "dismiss", escapeCloses: false, openOnHover: true } });
    expect(lines[0].keys).toBe("Survol");
    expect(lines.find((l) => l.keys === "Double-clic")?.action).toBe("ouvre l'île");
    expect(lines.find((l) => l.keys === "Balayage horizontal")?.action).toBe("fait disparaître l'île");
    expect(lines.some((l) => l.keys === "Échap")).toBe(false);
  });
});

describe("statusLines", () => {
  it("reports do not disturb", () => {
    expect(statusLines({ behavior: { doNotDisturb: true } })[0]).toContain("activé");
  });
});
