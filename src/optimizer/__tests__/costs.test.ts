import { describe, it, expect } from "vitest";
import { breakdownFor, diffPlans } from "../costs";
import type { Itinerary, ItineraryDay } from "../../types/itinerary";
import type { Place } from "../../types/place";

function place(id: string, category: Place["category"]): Place {
  return { id, name: id, lat: 30, lon: 78, category, source: "chat" };
}

const DAY: ItineraryDay = {
  date: "2026-07-10",
  dayNumber: 1,
  distanceKm: 8,
  travelMin: 30,
  items: [
    { id: "t1", kind: "travel", start: "10:00", end: "10:15", title: "To A", participants: [], estCostInr: 60 },
    { id: "a1", kind: "activity", start: "10:15", end: "11:45", title: "A", participants: [], estCostInr: 200, place: place("a1", "place") },
    { id: "c1", kind: "activity", start: "12:00", end: "13:00", title: "Cafe", participants: [], estCostInr: 400, place: place("c1", "cafe") },
    { id: "b1", kind: "booking", start: "13:00", end: "14:30", title: "Rokeby", participants: [], estCostInr: 900 },
    { id: "m1", kind: "meal", start: "14:30", end: "15:00", title: "Lunch", participants: [] },
    { id: "w1", kind: "work", start: "10:00", end: "15:00", title: "Work", participants: ["Kiran"] },
  ],
};

describe("breakdownFor", () => {
  const b = breakdownFor([DAY], 4, 4000);

  it("groups spending into categories", () => {
    const byCategory = Object.fromEntries(b.lines.map((l) => [l.category, l.perPersonInr]));
    expect(byCategory["travel"]).toBe(60);
    expect(byCategory["activities"]).toBe(200);
    expect(byCategory["food"]).toBe(400);
    expect(byCategory["bookings"]).toBe(900);
  });

  it("counts a café as food, not as an activity", () => {
    const food = b.lines.find((l) => l.category === "food");
    expect(food?.perPersonInr).toBe(400);
  });

  it("totals per person and for the group", () => {
    expect(b.perPersonInr).toBe(1560);
    expect(b.groupInr).toBe(1560 * 4);
  });

  it("marks a booking as fixed and everything else as an estimate", () => {
    for (const line of b.lines) {
      expect(line.certainty).toBe(line.category === "bookings" ? "fixed" : "estimate");
    }
  });

  it("works out what is left of the budget", () => {
    expect(b.remainingPerPersonInr).toBe(4000 - 1560);
  });

  it("reports going over budget as a negative, not zero", () => {
    expect(breakdownFor([DAY], 4, 1000).remainingPerPersonInr).toBe(-560);
  });

  it("returns null remaining when no budget was set", () => {
    expect(breakdownFor([DAY], 4, null).remainingPerPersonInr).toBeNull();
  });

  it("ignores items with no cost, like work blocks and free meals", () => {
    expect(b.lines.some((l) => l.perPersonInr === 0)).toBe(false);
  });

  it("handles an empty plan without dividing by zero", () => {
    const empty = breakdownFor([], 0, 4000);
    expect(empty.perPersonInr).toBe(0);
    expect(empty.groupInr).toBe(0);
  });

  it("orders lines by size, so the biggest cost is first", () => {
    const amounts = b.lines.map((l) => l.perPersonInr);
    expect([...amounts].sort((x, y) => y - x)).toEqual(amounts);
  });
});

function itinerary(days: ItineraryDay[], summary: Partial<Itinerary["summary"]> = {}): Itinerary {
  return {
    days,
    unscheduled: [],
    seed: 1,
    summary: {
      costPerPersonInr: 1000,
      travelMin: 60,
      travelSavedMin: 0,
      distanceKm: 10,
      clusters: 1,
      topVotedCovered: 1,
      topVotedTotal: 1,
      ...summary,
    },
  };
}

describe("diffPlans", () => {
  const dayWith = (date: string, ids: string[]): ItineraryDay => ({
    date,
    dayNumber: 1,
    distanceKm: 0,
    travelMin: 0,
    items: ids.map((id) => ({
      id,
      kind: "activity" as const,
      start: "10:00",
      end: "11:00",
      title: id,
      participants: [],
    })),
  });

  it("reports the headline numbers from both plans", () => {
    const d = diffPlans(
      itinerary([dayWith("d1", ["a"])], { travelMin: 140, costPerPersonInr: 7450 }),
      itinerary([dayWith("d1", ["a"])], { travelMin: 118, costPerPersonInr: 7620 }),
    );
    expect(d.travelMinBefore).toBe(140);
    expect(d.travelMinAfter).toBe(118);
    expect(d.costBefore).toBe(7450);
    expect(d.costAfter).toBe(7620);
  });

  it("spots an activity that moved to another day", () => {
    const d = diffPlans(
      itinerary([dayWith("2026-07-10", ["garden"])]),
      itinerary([dayWith("2026-07-11", ["garden"])]),
    );
    expect(d.moved).toEqual([{ name: "garden", from: "2026-07-10", to: "2026-07-11" }]);
    expect(d.added).toEqual([]);
    expect(d.removed).toEqual([]);
  });

  it("spots something added and something dropped", () => {
    const d = diffPlans(
      itinerary([dayWith("d1", ["a", "b"])]),
      itinerary([dayWith("d1", ["a", "c"])]),
    );
    expect(d.added).toEqual(["c"]);
    expect(d.removed).toEqual(["b"]);
  });

  it("reports no changes when the plans match", () => {
    const d = diffPlans(itinerary([dayWith("d1", ["a"])]), itinerary([dayWith("d1", ["a"])]));
    expect(d.added).toEqual([]);
    expect(d.removed).toEqual([]);
    expect(d.moved).toEqual([]);
  });
});
