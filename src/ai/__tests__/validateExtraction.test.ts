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

/** Bad items are dropped one by one (the response itself is still accepted). */
function itemsLeft(value: unknown): number {
  const r = validateExtraction(value, ROSTER);
  if (!r.ok) throw new Error(r.reason);
  return r.result.profiles[0]!.items.length;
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

  it("keeps a must-do sent as a category, filed as an interest", () => {
    const quirk = valid() as Record<string, any>;
    quirk["profiles"][0].items[0] = {
      category: "must_do",
      value: "Dudhsagar Falls",
      strength: "must_do",
      scope: "person",
      evidence: { messageIndex: 3, quote: "Dudhsagar Falls is a must" },
      confidence: 0.9,
    };
    quirk["groupSignals"].arrivalHint = "";
    const r = validateExtraction(quirk, ROSTER);
    if (!r.ok) throw new Error(r.reason);
    expect(r.result.profiles[0]!.items[0]).toMatchObject({ category: "interest", strength: "must_do" });
    expect(r.result.groupSignals.arrivalHint).toBeUndefined();
  });

  it("drops an item with no evidence", () => {
    const bad = valid() as Record<string, any>;
    delete bad["profiles"][0].items[0].evidence;
    expect(itemsLeft(bad)).toBe(0);
  });

  it("drops an item with an invalid strength value", () => {
    const bad = valid() as Record<string, any>;
    bad["profiles"][0].items[0].strength = "very hard";
    expect(itemsLeft(bad)).toBe(0);
  });

  it("drops an item with a negative message index", () => {
    const bad = valid() as Record<string, any>;
    bad["profiles"][0].items[0].evidence.messageIndex = -1;
    expect(itemsLeft(bad)).toBe(0);
  });

  it("drops an item with confidence outside 0-1", () => {
    const bad = valid() as Record<string, any>;
    bad["profiles"][0].items[0].confidence = 1.5;
    expect(itemsLeft(bad)).toBe(0);
  });

  it("rejects a non-object response", () => {
    expect(validateExtraction("not json", ROSTER).ok).toBe(false);
    expect(validateExtraction(null, ROSTER).ok).toBe(false);
  });
});

describe("evidence check", () => {
  const quoteOf = (msgs: { i: number; author: string; text: string }[]) => {
    const r = validateExtraction(valid(), ROSTER, msgs);
    if (!r.ok) throw new Error(r.reason);
    return r.result.profiles[0]!.items.map((i) => i.evidence.quote);
  };

  it("keeps an item whose quote is in the participant's own message", () => {
    expect(quoteOf([{ i: 13, author: "P1", text: "I have Remote work on Friday, 10 to 3." }])).toEqual(["remote work on Friday"]);
  });

  it("drops an item citing someone else's message", () => {
    expect(quoteOf([{ i: 13, author: "P2", text: "remote work on Friday" }])).toEqual([]);
  });

  it("drops an item citing a message that does not exist", () => {
    expect(quoteOf([{ i: 2, author: "P1", text: "remote work on Friday" }])).toEqual([]);
  });

  it("replaces a paraphrased quote with the real message text", () => {
    expect(quoteOf([{ i: 13, author: "P1", text: "Work call Fri 10 AM to 3 PM" }])).toEqual(["Work call Fri 10 AM to 3 PM"]);
  });
});

describe("invalid entries", () => {
  it("drops one item with an invented category and keeps the rest", () => {
    const v = valid();
    v.profiles[0]!.items.push({ ...v.profiles[0]!.items[0]!, category: "transport" });
    const r = validateExtraction(v, ROSTER);
    expect(r.ok && r.result.profiles[0]!.items.map((i) => i.category)).toEqual(["availability"]);
  });

  it("still rejects a response whose top-level shape is wrong", () => {
    const r = validateExtraction({ ...valid(), mentionedPlaces: "Kempty" }, ROSTER);
    expect(r.ok).toBe(false);
  });
});
