import { describe, expect, it } from "vitest";
import { charCount, clampNote, counterText, MAX_NOTE_CHARS, statusText } from "./note";
import { DEFAULT_NOTE_SETTINGS, readNoteSettings } from "./settings";

describe("quick note", () => {
  it("caps the text in characters, not UTF-16 units", () => {
    const emoji = "👍".repeat(MAX_NOTE_CHARS + 5);
    expect(charCount(clampNote(emoji))).toBe(MAX_NOTE_CHARS);
    expect(clampNote("court")).toBe("court");
  });

  it("shows the counter only near the limit", () => {
    expect(counterText("a".repeat(100))).toBeNull();
    expect(counterText("a".repeat(MAX_NOTE_CHARS))).toMatch(/^4\s000 \/ 4\s000$/);
  });

  it("words the saving state", () => {
    expect(statusText("idle")).toBeNull();
    expect(statusText("saved")).toBe("Enregistrée");
    expect(statusText("error")).toBe("Pas enregistrée");
  });

  it("reads its display settings with defaults", () => {
    expect(readNoteSettings({ notes: { fontSize: "large", monospace: true } })).toEqual({ fontSize: "large", monospace: true });
    expect(readNoteSettings({ notes: { fontSize: "huge", monospace: "yes" } })).toEqual(DEFAULT_NOTE_SETTINGS);
  });
});
