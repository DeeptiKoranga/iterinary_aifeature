import { describe, it, expect, vi } from "vitest";
import { constraintsFor, buildPlan } from "../build";
import type { ExtractionResult, PreferenceItem } from "../../types/extraction";

function item(p: Partial<PreferenceItem>): PreferenceItem {
  return {
    category: "interest",
    value: "x",
    strength: "soft",
    scope: "person",
    evidence: { messageIndex: 0, quote: "q" },
    confidence: 1,
    ...p,
  };
}

function extraction(items: PreferenceItem[]): ExtractionResult {
  return {
    profiles: [{ participant: "Kiran", items }],
    groupSignals: { statedMustDos: [] },
    conflicts: [],
    mentionedPlaces: [],
  };
}

describe("constraintsFor", () => {
  it("turns a hard work block into an unavailable window", () => {
    const c = constraintsFor(
      extraction([
        item({
          category: "availability",
          strength: "hard",
          value: "Remote work on Friday",
          structured: { dayOfWeek: "Friday", startTime: "10:00", endTime: "15:00" },
        }),
      ]),
      "Kiran",
    );
    expect(c).toEqual([
      { kind: "unavailable", dayOfWeek: "Friday", start: "10:00", end: "15:00", reason: "Remote work on Friday" },
    ]);
  });

  it("ignores a work block missing one end, rather than half-protecting it", () => {
    const c = constraintsFor(
      extraction([
        item({
          category: "availability",
          strength: "hard",
          value: "Remote work on Friday",
          structured: { dayOfWeek: "Friday", startTime: "10:00" },
        }),
      ]),
      "Kiran",
    );
    expect(c).toEqual([]);
  });

  it("turns a hard avoidance into exclusion keywords", () => {
    const c = constraintsFor(
      extraction([
        item({ category: "avoidance", strength: "hard", value: "No adventure activities like ziplining" }),
      ]),
      "Kiran",
    );
    expect(c[0]?.kind).toBe("excludes");
    if (c[0]?.kind === "excludes") {
      expect(c[0].keywords).toContain("adventure");
      expect(c[0].keywords).toContain("ziplining");
      // Filler words must not become exclusions, or everything matches.
      expect(c[0].keywords).not.toContain("like");
      expect(c[0].keywords).not.toContain("activities");
    }
  });

  it("does not turn a soft preference into a constraint", () => {
    const c = constraintsFor(
      extraction([
        item({ category: "avoidance", strength: "soft", value: "Avoid long cab rides" }),
      ]),
      "Kiran",
    );
    expect(c).toEqual([]);
  });

  it("only returns constraints belonging to the person asked about", () => {
    const e: ExtractionResult = {
      profiles: [
        {
          participant: "Kiran",
          items: [item({ category: "avoidance", strength: "hard", value: "No ziplining" })],
        },
        { participant: "Vijay", items: [] },
      ],
      groupSignals: { statedMustDos: [] },
      conflicts: [],
      mentionedPlaces: [],
    };
    expect(constraintsFor(e, "Vijay")).toEqual([]);
    expect(constraintsFor(e, "Kiran")).toHaveLength(1);
  });
});


const planInput = {
  tripId: "patna", participants: ["Aanya", "Rohan"], extraction: extraction([]), bookings: [], mustDoKeys: [],
  recommendations: {
    recommendations: [{ place: { id: "museum", name: "Bihar Museum", lat: 25.6, lon: 85.1, category: "place" as const, source: "chat" as const }, matchPercent: 80, reason: "History", bestFor: [], flags: [] }],
    unknownIds: [], rejectedSuggestions: [{ name: "Golghar", reason: "no confident match" }],
  },
  logistics: { arrivalDate: "2026-11-20", departureDate: "2026-11-20", arrivalTime: "08:00", departureTime: "20:00", accommodation: { name: "Hotel", lat: 25.61, lon: 85.12 }, transport: "cab" as const, budgetPerPersonInr: 6000 },
};

it("keeps a selected unlocated stop in the plan without routing it or adding unrelated mapped stops", async () => {
  const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
  try {
    const plan = await buildPlan({ ...planInput, votes: { "patna|unlocated:golghar|Aanya": "in" } });
    expect(plan.unscheduled).toContainEqual({ placeId: "unlocated:golghar", name: "Golghar", reason: "Location unverified. Kept in your trip; confirm its location to schedule it." });
    expect(plan.days.flatMap((d) => d.items).filter((i) => i.kind === "activity")).toEqual([]);
    expect(plan.summary.topVotedTotal).toBe(1);
    expect(plan.summary.topVotedCovered).toBe(0);
    expect(fetcher).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});

it("routes confirmed picks alongside an unlocated pick while keeping unknown coordinates out of the matrix", async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: false })));
  vi.stubGlobal("fetch", fetcher);
  try {
    const plan = await buildPlan({ ...planInput, votes: { "patna|unlocated:golghar|Aanya": "in", "patna|museum|Rohan": "in" } });
    const nodes = JSON.parse(fetcher.mock.calls[0]![1].body).nodes;
    expect(nodes.map((n: { id: string }) => n.id)).toEqual(["accommodation", "museum"]);
    expect(plan.days.flatMap((d) => d.items).some((i) => i.title === "Bihar Museum")).toBe(true);
    expect(plan.unscheduled.map((u) => u.name)).toContain("Golghar");
    expect(plan.summary.topVotedTotal).toBe(2);
  } finally { vi.unstubAllGlobals(); }
});

it.each(["maybe", "skip"] as const)("does not add a %s-only unlocated idea to the plan", async (vote) => {
  const plan = await buildPlan({ ...planInput, recommendations: { ...planInput.recommendations, recommendations: [] }, votes: { "patna|unlocated:golghar|Aanya": vote } });
  expect(plan.unscheduled).toEqual([]);
  expect(plan.summary.topVotedTotal).toBe(0);
});
