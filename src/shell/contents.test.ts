import { describe, expect, it } from "vitest";
import { expandedHeight, MIN_EXPANDED_HEIGHT_PX, orderContents, type IslandContent } from "./contents";

const content = (id: string, priority: number, panelHeight = 50): IslandContent => ({
  id,
  priority,
  badge: id,
  panel: id,
  panelHeight,
});

describe("island contents", () => {
  it("orders by priority and keeps registration order on ties", () => {
    const ordered = orderContents([content("a", 1), content("b", 5), content("c", 1)]);
    expect(ordered.map((c) => c.id)).toEqual(["b", "a", "c"]);
  });

  it("does not mutate its input", () => {
    const input = [content("a", 1), content("b", 5)];
    orderContents(input);
    expect(input.map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("sizes the expanded island from its panels", () => {
    expect(expandedHeight([])).toBe(MIN_EXPANDED_HEIGHT_PX);
    expect(expandedHeight([content("a", 1, 10)])).toBe(MIN_EXPANDED_HEIGHT_PX);
    expect(expandedHeight([content("a", 1, 72), content("b", 1, 42)])).toBe(72 + 42 + 14 + 44);
  });
});
