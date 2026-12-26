import { describe, expect, it } from "vitest";
import { diagnosticLines, framesPerSecond, heapMb } from "./diagnostics";

describe("diagnostics", () => {
  it("counts frames per second", () => {
    expect(framesPerSecond(59, 1000)).toBe(59);
    expect(framesPerSecond(30, 500)).toBe(60);
    expect(framesPerSecond(10, 0)).toBe(0);
  });

  it("reads the heap only where the engine gives it", () => {
    expect(heapMb({ memory: { usedJSHeapSize: 20 * 1024 * 1024 } })).toBe(20);
    expect(heapMb({})).toBeNull();
    expect(heapMb(null)).toBeNull();
  });

  it("formats the lines", () => {
    expect(diagnosticLines({ fps: 60, memoryMb: null, scale: 1.5, ipcMs: 0.84 })).toEqual(["60 img/s", "mémoire : ?", "échelle : 150 %", "IPC : 0.8 ms"]);
  });
});
