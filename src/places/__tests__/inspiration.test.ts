import { expect, it } from "vitest";
import { inspirationPlaces } from "../inspiration";
import { GAZETTEER } from "../gazetteer";

it("has three named discussion ideas for each bundled destination and full label", () => {
  for (const entry of GAZETTEER) {
    const names = inspirationPlaces(entry.name);
    expect(names).toHaveLength(3);
    expect(new Set(names).size).toBe(3);
    expect(inspirationPlaces(entry.label)).toEqual(names);
  }
});
it("does not invent attractions or confuse a different city with the same name", () => {
  expect(inspirationPlaces("Hyderabad, Pakistan")).toBeUndefined();
  expect(inspirationPlaces("Unknown destination")).toBeUndefined();
  expect(inspirationPlaces("  gOa  ")).toEqual(inspirationPlaces("Goa"));
});
