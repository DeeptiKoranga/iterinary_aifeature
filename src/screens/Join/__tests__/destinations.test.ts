import { describe, it, expect } from "vitest";
import { GAZETTEER } from "../../../places/gazetteer";

/** The curated list is what makes an ambiguous name like "Kochi" resolve to
 *  Kerala rather than the Japanese prefecture the geocoder returned. */
describe("curated destinations", () => {
  it("holds Kochi in Kerala, not the Japanese prefecture", () => {
    const kochi = GAZETTEER.find((e) => e.name === "Kochi");
    expect(kochi?.label).toContain("Kerala");
    expect(kochi?.lat).toBeCloseTo(9.93, 1);
    expect(kochi?.lon).toBeCloseTo(76.27, 1);
  });

  it("has no duplicate names, so an exact match is unambiguous", () => {
    const names = GAZETTEER.map((e) => e.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it("gives every entry real coordinates", () => {
    for (const e of GAZETTEER) {
      expect(Math.abs(e.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(e.lon)).toBeLessThanOrEqual(180);
      expect(e.lat).not.toBe(0);
    }
  });
});
