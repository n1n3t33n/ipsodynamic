import { describe, expect, it } from "vitest";
import { kindLabel, shelfTitle, tileTitle, bundleLabel, localDay } from "./shelf";
import type { ShelfItem } from "./types";

const item = (name: string, extra: Partial<ShelfItem> = {}): ShelfItem => ({
  id: 1,
  name,
  isDir: false,
  missing: false,
  ...extra,
});

describe("shelf view", () => {
  it("labels tiles by kind", () => {
    expect(kindLabel(item("rapport.pdf"))).toBe("PDF");
    expect(kindLabel(item("photo.jpeg"))).toBe("JPEG");
    expect(kindLabel(item("archive.markdown"))).toBe("MARK");
    expect(kindLabel(item("Projets", { isDir: true }))).toBe("DOS");
    expect(kindLabel(item("Makefile"))).toBe("FIC");
    expect(kindLabel(item(".gitignore"))).toBe("FIC");
    expect(kindLabel(item("fin."))).toBe("FIC");
  });

  it("counts items", () => {
    expect(shelfTitle(1)).toBe("Étagère · 1 élément");
    expect(shelfTitle(3)).toBe("Étagère · 3 éléments");
  });

  it("explains missing files", () => {
    expect(tileTitle(item("a.txt", { missing: true }))).toContain("déplacé ou supprimé");
    expect(tileTitle(item("a.txt"))).toContain("glisser");
  });
});

describe("shelf archive", () => {
  it("names the day in local time and words the button", () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(bundleLabel("idle")).toBe("ZIP");
    expect(bundleLabel("busy")).toBe("Compression…");
    expect(bundleLabel("failed")).toBe("Archive impossible");
  });
});
