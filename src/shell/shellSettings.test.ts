import { describe, expect, it } from "vitest";
import { DEFAULT_SHELL_SETTINGS, effectiveMotion, readShellSettings, themeAttributes } from "./shellSettings";

describe("readShellSettings", () => {
  it("uses defaults when nothing is loaded", () => {
    expect(readShellSettings({})).toEqual(DEFAULT_SHELL_SETTINGS);
  });

  it("keeps valid values and replaces wrong types or unknown choices", () => {
    const s = readShellSettings({
      appearance: { material: "glass", accent: "neon", customAccent: "red", textScale: "big" },
      island: { idleWidth: 220, pillHeight: Number.NaN },
      motion: { level: "off" },
    });
    expect(s.appearance.material).toBe("glass");
    expect(s.appearance.accent).toBe("azure");
    expect(s.appearance.customAccent).toBe("#4ba3ff");
    expect(s.appearance.textScale).toBe(100);
    expect(s.island.idleWidth).toBe(220);
    expect(s.island.pillHeight).toBe(34);
    expect(s.motion.level).toBe("off");
  });
});

describe("effectiveMotion", () => {
  it("lets the Windows preference reduce full motion only", () => {
    expect(effectiveMotion("full", true)).toBe("reduced");
    expect(effectiveMotion("full", false)).toBe("full");
    expect(effectiveMotion("off", true)).toBe("off");
  });
});

describe("themeAttributes", () => {
  it("turns settings into data attributes and CSS variables", () => {
    const appearance = { ...DEFAULT_SHELL_SETTINGS.appearance, material: "glass" as const, glassTint: 85, font: "system" as const };
    const { data, vars } = themeAttributes(appearance, "reduced");
    expect(data).toMatchObject({ theme: "glass", motion: "reduced", shadow: "on" });
    expect(vars["--glass-tint"]).toBe("0.85");
    expect(vars["--font-ui"]).toContain("Segoe UI");
  });

  it("keeps the theme font for Inter and marks high contrast", () => {
    const appearance = { ...DEFAULT_SHELL_SETTINGS.appearance, highContrast: true };
    const { data, vars } = themeAttributes(appearance, "full");
    expect(data.contrast).toBe("high");
    expect(vars["--font-ui"]).toBeUndefined();
  });

  it("an unknown saved font falls back to Inter", () => {
    expect(readShellSettings({ appearance: { font: "comic" } }).appearance.font).toBe("inter");
    expect(readShellSettings({ appearance: { font: "orbitron" } }).appearance.font).toBe("orbitron");
  });
});
