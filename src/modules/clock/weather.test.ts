import { describe, expect, it } from "vitest";
import { formatTemperature, weatherText } from "./weather";

describe("weather", () => {
  it("rounds and uses a real minus sign", () => {
    expect(formatTemperature(8.6)).toBe("9°");
    expect(formatTemperature(-3.2)).toBe("\u22123°");
    expect(formatTemperature(-0.2)).toBe("0°");
  });

  it("joins the parts it has", () => {
    const base = { temperatureC: 9, sky: "cloudy", label: "Nuageux", isDay: true } as const;
    expect(weatherText({ ...base, city: "Paris" })).toBe("9° · Nuageux · Paris");
    expect(weatherText({ ...base, city: "" })).toBe("9° · Nuageux");
  });
});
