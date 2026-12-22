import { describe, expect, it } from "vitest";
import { clipboardPanelHeight, entryMeta, MAX_ROWS, sizeHint, visibleEntries } from "./history";
import type { ClipEntry } from "./types";

const entry = (id: number, extra: Partial<ClipEntry> = {}): ClipEntry => ({
  id,
  preview: `texte ${id}`,
  chars: 7,
  lines: 1,
  copiedMs: 0,
  ...extra,
});

describe("clipboard history view", () => {
  it("shows at most a few rows and sizes the panel for them", () => {
    const many = Array.from({ length: 9 }, (_, i) => entry(i));
    expect(visibleEntries(many)).toHaveLength(MAX_ROWS);
    expect(clipboardPanelHeight(9)).toBe(clipboardPanelHeight(MAX_ROWS));
    expect(clipboardPanelHeight(1)).toBeLessThan(clipboardPanelHeight(2));
  });

  it("hints at long or multi-line copies only", () => {
    expect(sizeHint(entry(1))).toBe("");
    expect(sizeHint(entry(1, { lines: 4, chars: 80 }))).toBe("4 lignes");
    expect(sizeHint(entry(1, { chars: 240 }))).toBe("240 car.");
  });

  it("describes a row, or confirms a fresh copy", () => {
    const now = 1_000_000;
    expect(entryMeta(entry(1, { copiedMs: now }), now, null)).toBe("à l'instant");
    expect(entryMeta(entry(1, { lines: 2, copiedMs: now - 120_000 }), now, null)).toBe("2 lignes · il y a 2 min");
    expect(entryMeta(entry(1), now, 1)).toBe("Copié ✓");
  });
});
