import { describe, it, expect } from "vitest";
import { nameOverlap, pickBestMatch } from "../_shared/nameMatch";

describe("nameOverlap", () => {
  it("is 1 for an exact match", () => {
    expect(nameOverlap("Kempty Falls", "Kempty Falls")).toBe(1);
  });

  it("is partial when only some words match", () => {
    expect(nameOverlap("Kempty Falls", "Kempty APHC")).toBeCloseTo(0.5);
  });

  it("ignores case and punctuation", () => {
    expect(nameOverlap("Camel's Back Road", "camels back road")).toBeGreaterThan(0.6);
  });
});

describe("pickBestMatch — the real mis-resolutions from the M4 run", () => {
  it("rejects Kempty Falls resolving to a health centre", () => {
    expect(pickBestMatch("Kempty Falls", [{ name: "Kempty APHC" }])).toBeNull();
  });

  it("rejects Landour resolving to a hospital", () => {
    expect(pickBestMatch("Landour", [{ name: "Landour Community hospital" }])).toBeNull();
  });

  it("prefers the real place when it is among the candidates", () => {
    const best = pickBestMatch("Kempty Falls", [
      { name: "Kempty APHC" },
      { name: "Kempty Falls" },
    ]);
    expect(best?.name).toBe("Kempty Falls");
  });

  it("keeps a correct match that happens to carry extra words", () => {
    const best = pickBestMatch("George Everest", [
      { name: "Sir George Everest Heritage Site" },
    ]);
    expect(best?.name).toContain("George Everest");
  });

  it("still allows a facility when the query asked for one", () => {
    const best = pickBestMatch("Landour Community Hospital", [
      { name: "Landour Community hospital" },
    ]);
    expect(best).not.toBeNull();
  });

  it("returns null for an empty candidate list", () => {
    expect(pickBestMatch("Anything", [])).toBeNull();
  });
});

describe("pickBestMatch — generic place words must not carry a match", () => {
  /** Both observed live: a Mussoorie chat geocoded against Goa produced these. */
  it("rejects Kempty Falls resolving to a different waterfall", () => {
    expect(pickBestMatch("Kempty Falls", [{ name: "Latuechoozor Falls" }])).toBeNull();
  });

  it("rejects Mall Road resolving to a different road", () => {
    expect(pickBestMatch("Mall Road Mussoorie", [{ name: "Nu Road" }])).toBeNull();
  });

  it("still accepts the right waterfall", () => {
    const best = pickBestMatch("Kempty Falls", [
      { name: "Latuechoozor Falls" },
      { name: "Kempty waterfall" },
    ]);
    expect(best?.name).toBe("Kempty waterfall");
  });

  it("accepts an exact match made only of generic words", () => {
    expect(pickBestMatch("Mall Road", [{ name: "Mall Road" }])?.name).toBe("Mall Road");
  });

  it("keeps accepting distinctive matches with extra words", () => {
    expect(
      pickBestMatch("Baga Beach", [{ name: "Baga Beach, North Goa" }])?.name,
    ).toContain("Baga");
  });
});
