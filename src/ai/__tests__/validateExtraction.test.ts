import { describe, it, expect } from "vitest";
import { validateExtraction } from "../extraction";

const ROSTER = ["P1", "P2"];

function valid() {
  return {
    profiles: [
      {
        participant: "P1",
        items: [
          {
            category: "availability",
            value: "Work 10:00-15:00 Friday",
            strength: "hard",
            scope: "person",
            structured: { dayOfWeek: "Friday", startTime: "10:00", endTime: "15:00" },
            evidence: { messageIndex: 13, quote: "remote work on Friday" },
            confidence: 0.95,
          },
        ],
      },
    ],
    groupSignals: { budgetPerPersonInr: 4000, statedMustDos: [] },
    conflicts: [],
    mentionedPlaces: ["Kempty Falls"],
  };
}

describe("validateExtraction", () => {
  it("accepts a well-formed response", () => {
    const r = validateExtraction(valid(), ROSTER);
    expect(r.ok).toBe(true);
  });

  it("rejects a participant who is not on the roster", () => {
    const bad = valid();
    bad.profiles[0]!.participant = "P9";
    const r = validateExtraction(bad, ROSTER);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("Invented participants");
  });

  it("rejects an item with no evidence", () => {
    const bad = valid() as Record<string, any>;
    delete bad["profiles"][0].items[0].evidence;
    expect(validateExtraction(bad, ROSTER).ok).toBe(false);
  });

  it("rejects an invalid strength value", () => {
    const bad = valid() as Record<string, any>;
    bad["profiles"][0].items[0].strength = "very hard";
    expect(validateExtraction(bad, ROSTER).ok).toBe(false);
  });

  it("rejects a negative message index", () => {
    const bad = valid() as Record<string, any>;
    bad["profiles"][0].items[0].evidence.messageIndex = -1;
    expect(validateExtraction(bad, ROSTER).ok).toBe(false);
  });

  it("rejects confidence outside 0-1", () => {
    const bad = valid() as Record<string, any>;
    bad["profiles"][0].items[0].confidence = 1.5;
    expect(validateExtraction(bad, ROSTER).ok).toBe(false);
  });

  it("rejects a non-object response", () => {
    expect(validateExtraction("not json", ROSTER).ok).toBe(false);
    expect(validateExtraction(null, ROSTER).ok).toBe(false);
  });
});
