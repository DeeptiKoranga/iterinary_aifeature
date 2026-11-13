import { describe, it, expect } from "vitest";
import { normaliseName, isSamePlace, dedupePlaces, limitChains } from "../_shared/placeName";

describe("normaliseName", () => {
  it("treats an accented name as the same", () => {
    expect(normaliseName("Café Coffee Day")).toBe(normaliseName("Cafe Coffee Day"));
  });

  it("ignores punctuation and spacing", () => {
    expect(normaliseName("Dylan's  Cafe")).toBe(normaliseName("Dylans Cafe"));
    expect(normaliseName("  The Mountain Cafe ")).toBe("the mountain cafe");
  });

  it("keeps genuinely different names apart", () => {
    expect(normaliseName("Midway Cafe")).not.toBe(normaliseName("Mountain Cafe"));
  });
});

describe("isSamePlace", () => {
  const base = { name: "Cafe Coffee Day", lat: 30.4575, lon: 78.0712 };

  it("matches the real duplicate that appeared on screen", () => {
    expect(isSamePlace(base, { name: "Café Coffee Day", lat: 30.4576, lon: 78.0713 })).toBe(true);
  });

  /** A chain has real branches across a town. Those are different places,
   *  and collapsing them would hide somewhere the group could actually go. */
  it("keeps two branches of the same chain apart", () => {
    expect(isSamePlace(base, { name: "Cafe Coffee Day", lat: 30.4904, lon: 78.0396 })).toBe(false);
  });

  it("does not merge different venues that happen to be next door", () => {
    expect(isSamePlace(base, { name: "Midway Cafe", lat: 30.4575, lon: 78.0712 })).toBe(false);
  });
});

describe("dedupePlaces", () => {
  it("keeps the first of each venue, in order", () => {
    const out = dedupePlaces([
      { name: "Cafe Coffee Day", lat: 30.4575, lon: 78.0712 },
      { name: "Café Coffee Day", lat: 30.4576, lon: 78.0713 },
      { name: "Midway Cafe", lat: 30.458, lon: 78.07 },
    ]);
    expect(out.map((p) => p.name)).toEqual(["Cafe Coffee Day", "Midway Cafe"]);
  });

  it("leaves a list with no duplicates untouched", () => {
    const list = [
      { name: "A", lat: 30.1, lon: 78.1 },
      { name: "B", lat: 30.2, lon: 78.2 },
    ];
    expect(dedupePlaces(list)).toHaveLength(2);
  });
});

describe("limitChains", () => {
  /** Mall Road really does have three Cafe Coffee Days, 592 m and 670 m
   *  apart. All three are real; showing all three is not useful. */
  const mallRoad = [
    { name: "Cafe Coffee Day", lat: 30.46027, lon: 78.06618 },
    { name: "Midway Cafe", lat: 30.458, lon: 78.07 },
    { name: "Cafe Coffee Day", lat: 30.45863, lon: 78.07205 },
    { name: "Snow View", lat: 30.4571, lon: 78.0718 },
    { name: "Café Coffee Day", lat: 30.45608, lon: 78.07839 },
  ];

  it("keeps one outlet of a chain, however it is spelled", () => {
    const out = limitChains(mallRoad);
    expect(out.filter((p) => /coffee day/i.test(p.name))).toHaveLength(1);
  });

  it("keeps the nearest one, which Geoapify returns first", () => {
    const out = limitChains(mallRoad);
    const ccd = out.find((p) => /coffee day/i.test(p.name));
    expect(ccd?.lat).toBeCloseTo(30.46027, 4);
  });

  it("does not touch the distinct places", () => {
    const names = limitChains(mallRoad).map((p) => p.name);
    expect(names).toContain("Midway Cafe");
    expect(names).toContain("Snow View");
  });

  it("preserves order", () => {
    expect(limitChains(mallRoad).map((p) => p.name)).toEqual([
      "Cafe Coffee Day",
      "Midway Cafe",
      "Snow View",
    ]);
  });

  it("allows more per chain when asked", () => {
    expect(limitChains(mallRoad, 2).filter((p) => /coffee day/i.test(p.name))).toHaveLength(2);
  });
});
