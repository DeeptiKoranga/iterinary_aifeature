import { describe, it, expect } from "vitest";
import { titleMatches } from "../photos";

/**
 * Wikipedia search returns something for almost any query, so the guard
 * matters more than the fetch. Every case below was observed live.
 */
describe("titleMatches", () => {
  it("rejects the article a café search actually returned", () => {
    expect(titleMatches("Dylan's Cafe Shillong", "Deaths in January 2022")).toBe(false);
  });

  it("rejects the town standing in for a place inside it", () => {
    // "Lal Tibba" returned the Mussoorie page, whose photo is of the town.
    expect(titleMatches("Lal Tibba", "Mussoorie")).toBe(false);
    expect(titleMatches("Mall Road Mussoorie", "Mussoorie")).toBe(false);
  });

  it("accepts a landmark that really matched", () => {
    expect(titleMatches("Kempty Falls", "Kempty Falls")).toBe(true);
    expect(titleMatches("Charminar", "Charminar")).toBe(true);
    expect(titleMatches("Basilica of Bom Jesus", "Basilica of Bom Jesus")).toBe(true);
  });

  it("accepts a close variant of the same place", () => {
    expect(titleMatches("Golconda Fort", "Golconda")).toBe(true);
  });

  it("rejects something merely sharing a generic word", () => {
    expect(titleMatches("Kempty Falls", "Angel Falls")).toBe(false);
    expect(titleMatches("Mall Road", "Abbey Road")).toBe(false);
  });

  it("rejects an empty or nonsense title", () => {
    expect(titleMatches("Kempty Falls", "")).toBe(false);
    expect(titleMatches("", "Kempty Falls")).toBe(false);
  });
});
