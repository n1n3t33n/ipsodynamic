import { describe, expect, it } from "vitest";
import { justFinished, rankSessions, statusLabel, summarize } from "./summary";
import type { AgentSession } from "./types";

const session = (over: Partial<AgentSession>): AgentSession => ({
  id: "s",
  source: "claude-code",
  project: "app",
  status: "idle",
  tool: null,
  updatedMs: 0,
  ...over,
});

describe("agents summary", () => {
  it("returns null when there is no session", () => {
    expect(summarize([])).toBeNull();
  });

  it("puts a waiting session before a more recent working one", () => {
    const working = session({ id: "a", status: "working", updatedMs: 10 });
    const waiting = session({ id: "b", status: "waiting", updatedMs: 1 });
    expect(rankSessions([working, waiting]).map((s) => s.id)).toEqual(["b", "a"]);
  });

  it("does not mutate its input", () => {
    const input = [session({ id: "a", updatedMs: 1 }), session({ id: "b", updatedMs: 2 })];
    rankSessions(input);
    expect(input.map((s) => s.id)).toEqual(["a", "b"]);
  });

  it("builds the compact headline from the most urgent session", () => {
    const summary = summarize([
      session({ project: "api", status: "done" }),
      session({ project: "web", status: "working", tool: "Bash" }),
    ]);
    expect(summary).toEqual({ tone: "working", headline: "web · Bash…", count: 2 });
  });

  it("labels each status", () => {
    expect(statusLabel(session({ status: "working" }))).toBe("Réfléchit…");
    expect(statusLabel(session({ status: "waiting", tool: "Edit" }))).toBe("Attend ton accord (Edit)");
    expect(statusLabel(session({ status: "waiting" }))).toBe("Attend ta réponse");
    expect(statusLabel(session({ status: "done" }))).toBe("Terminé");
    expect(statusLabel(session({ status: "idle" }))).toBe("Prêt");
  });
});

describe("agents priority", () => {
  it("puts waiting above working above done above idle", async () => {
    const { agentsPriority } = await import("./summary");
    const p = (tone: "waiting" | "working" | "done" | "idle") => agentsPriority({ tone, headline: "", count: 1 });
    expect(p("waiting")).toBeGreaterThan(p("working"));
    expect(p("working")).toBeGreaterThan(p("done"));
    expect(p("done")).toBeGreaterThan(p("idle"));
  });
});

describe("justFinished", () => {
  it("is true when a working session turns done", () => {
    expect(justFinished([session({ status: "working" })], [session({ status: "done" })])).toBe(true);
  });

  it("ignores sessions already done or seen for the first time", () => {
    expect(justFinished([session({ status: "done" })], [session({ status: "done" })])).toBe(false);
    expect(justFinished([], [session({ status: "done" })])).toBe(false);
  });
});
