import { describe, it, expect } from "vitest";
import { offlineGeocoder } from "../geocode";
import { searchGazetteer } from "../gazetteer";

describe("offlineGeocoder", () => {
  it("resolves a known destination with coordinates", async () => {
    const { destination } = await offlineGeocoder.resolve("Goa");
    expect(destination.source).toBe("offline");
    expect(destination.lat).toBeCloseTo(15.4909);
    expect(destination.lon).toBeCloseTo(73.8278);
  });

  it("is case and whitespace insensitive", async () => {
    const { destination } = await offlineGeocoder.resolve("  hyderabad ");
    expect(destination.name).toBe("Hyderabad");
  });

  it("accepts an unknown destination rather than rejecting it", async () => {
    const { destination } = await offlineGeocoder.resolve("Wakanda");
    expect(destination.name).toBe("Wakanda");
    expect(destination.source).toBe("pending");
    expect(destination.lat).toBeUndefined();
  });
});

describe("searchGazetteer", () => {
  it("ranks prefix matches ahead of substring matches", () => {
    const results = searchGazetteer("man");
    expect(results[0]?.name).toBe("Manali");
  });

  it("returns nothing for an empty query", () => {
    expect(searchGazetteer("   ")).toEqual([]);
  });
});

describe("dropDestinationItself", () => {
  it("removes the destination so the town is not an activity", async () => {
    const { dropDestinationItself } = await import("../discover");
    expect(dropDestinationItself(["Mussoorie", "Kempty Falls"], "Mussoorie")).toEqual([
      "Kempty Falls",
    ]);
  });

  it("ignores case and surrounding whitespace", async () => {
    const { dropDestinationItself } = await import("../discover");
    expect(dropDestinationItself([" mussoorie ", "Mall Road"], "Mussoorie")).toEqual([
      "Mall Road",
    ]);
  });

  it("keeps everything when no destination is given", async () => {
    const { dropDestinationItself } = await import("../discover");
    expect(dropDestinationItself(["Mussoorie"], undefined)).toEqual(["Mussoorie"]);
  });

  it("does not remove a place that merely contains the destination name", async () => {
    const { dropDestinationItself } = await import("../discover");
    expect(dropDestinationItself(["Mussoorie Lake"], "Mussoorie")).toEqual(["Mussoorie Lake"]);
  });
});
