import { describe, expect, it } from "vitest";
import { assistantsPanelHeight, shortAddress } from "./assistants";

describe("assistants tab", () => {
  it("grows by whole rows of four", () => {
    expect(assistantsPanelHeight(1)).toBe(assistantsPanelHeight(4));
    expect(assistantsPanelHeight(5)).toBeGreaterThan(assistantsPanelHeight(4));
    expect(assistantsPanelHeight(0)).toBe(assistantsPanelHeight(1));
  });

  it("shows a short address", () => {
    expect(shortAddress("https://www.perplexity.ai/")).toBe("perplexity.ai");
    expect(shortAddress("not a url")).toBe("not a url");
  });
});
