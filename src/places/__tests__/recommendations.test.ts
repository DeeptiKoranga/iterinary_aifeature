import { expect, it } from "vitest";
import { cleanRecommendations } from "../recommendations";

it("deduplicates unlocated names, drops those already mapped and recognises saved chat requests", () => {
  const result = cleanRecommendations({
    recommendations: [{ place: { id: "mapped", name: "Bihar Museum", lat: 25.6, lon: 85.1, category: "place", source: "chat" }, matchPercent: 80, reason: "History", bestFor: [], flags: [] }],
    unknownIds: [], rejectedSuggestions: [
      { name: "Golghar", reason: "no confident match" },
      { name: " GOLGHAR ", reason: "lookup failed" },
      { name: "Bihar Museum", reason: "lookup failed" },
    ],
  }, ["Golghar"]);
  expect(result.rejectedSuggestions).toEqual([{ name: "Golghar", reason: "no confident match", category: "place", source: "chat" }]);
});
