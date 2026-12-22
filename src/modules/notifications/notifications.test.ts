import { describe, expect, it } from "vitest";
import {
  badgeText,
  displayFor,
  HINT_PANEL_HEIGHT,
  listPanelHeight,
  rowHeadline,
  rowHeight,
  rowMeta,
} from "./notifications";
import type { NotificationView } from "./types";

const view = (extra: Partial<NotificationView> = {}): NotificationView => ({
  key: "app#1",
  app: "Discord",
  title: "Alice",
  body: "Salut !",
  createdMs: 0,
  ...extra,
});

describe("notifications view", () => {
  it("shows the list, a hint to follow apps, or nothing", () => {
    expect(displayFor({ active: false, followedCount: 2, items: [view()] })).toBe("none");
    expect(displayFor({ active: true, followedCount: 0, items: [] })).toBe("hint");
    expect(displayFor({ active: true, followedCount: 1, items: [] })).toBe("none");
    expect(displayFor({ active: true, followedCount: 1, items: [view()] })).toBe("list");
  });

  it("never shows more than Rust sent for the chosen detail level", () => {
    expect(badgeText(view())).toBe("Discord · Alice");
    expect(badgeText(view({ title: null, body: null }))).toBe("Discord");
    expect(rowHeadline(view({ title: null, body: null }))).toBe("Discord");
  });

  it("adds the app name to the age only when the title is the headline", () => {
    const now = 3 * 60_000;
    expect(rowMeta(view(), now)).toBe("Discord · il y a 3 min");
    expect(rowMeta(view({ title: null }), now)).toBe("il y a 3 min");
  });

  it("sizes rows and the panel for what is shown", () => {
    expect(rowHeight(view())).toBeGreaterThan(rowHeight(view({ body: null })));
    const one = listPanelHeight([view()]);
    expect(listPanelHeight([view(), view({ body: null })])).toBeGreaterThan(one);
    expect(HINT_PANEL_HEIGHT).toBeGreaterThan(0);
  });
});
