import { describe, it, expect } from "vitest";
import { reducer, initialState } from "../reducer";
import { voteKey } from "../votes";
import type { AppState } from "../types";
import type { Trip } from "../../types/domain";

function trip(id: string): Trip {
  return {
    id,
    name: `Trip ${id}`,
    destination: { name: "Mussoorie", source: "offline", lat: 30.46, lon: 78.07 },
    dateLabel: "12–15 July",
    phase: "itinerary",
    imageUrl: "x",
    participants: [{ id: "p-aman", name: "Aman", role: "host" }],
    createdAt: 1,
    updatedAt: 1,
  };
}

/** A trip with everything hanging off it: the chat, what was extracted from
 *  it, the votes, the plan. All of it has to go together. */
function loaded(): AppState {
  return {
    ...initialState,
    hydrated: true,
    trips: { a: trip("a"), b: trip("b") },
    tripOrder: ["a", "b"],
    chats: {
      a: { tripId: "a", fileName: "a.txt", importedAt: 1, chat: { messages: [], participants: [], format: "bracketed", systemLineCount: 0 } },
      b: { tripId: "b", fileName: "b.txt", importedAt: 1, chat: { messages: [], participants: [], format: "bracketed", systemLineCount: 0 } },
    },
    extractions: {
      a: { tripId: "a", createdAt: 1, promptVersion: "v", result: { profiles: [], groupSignals: { statedMustDos: [] }, conflicts: [], mentionedPlaces: [] }, removed: [], lockedBy: [] },
    },
    recommendations: { a: { recommendations: [], unknownIds: [], rejectedSuggestions: [] } },
    logistics: {
      a: { arrivalDate: "2026-07-10", arrivalTime: "09:00", departureDate: "2026-07-12", departureTime: "19:00", accommodation: null, transport: "cab", budgetPerPersonInr: 4000 },
    },
    bookings: { a: [] },
    itineraries: {
      a: { days: [], unscheduled: [], seed: 1, summary: { costPerPersonInr: 0, travelMin: 0, travelSavedMin: 0, distanceKm: 0, clusters: 0, topVotedCovered: 0, topVotedTotal: 0 } },
    },
    votes: { [voteKey("a", "p1", "Aman")]: "in", [voteKey("b", "p1", "Aman")]: "in" },
    mustDos: [voteKey("a", "p1", "Aman"), voteKey("b", "p2", "Aman")],
  };
}

describe("deleting a trip", () => {
  const after = reducer(loaded(), { type: "trip/deleted", tripId: "a" });

  it("removes the trip and its place in the order", () => {
    expect(after.trips["a"]).toBeUndefined();
    expect(after.tripOrder).toEqual(["b"]);
  });

  /** Extracted preferences carry people's work hours, dietary needs and
   *  mobility limits. Leaving them behind would make "delete" mean "hide". */
  it("deletes everything derived from it", () => {
    expect(after.chats["a"]).toBeUndefined();
    expect(after.extractions["a"]).toBeUndefined();
    expect(after.recommendations["a"]).toBeUndefined();
    expect(after.logistics["a"]).toBeUndefined();
    expect(after.bookings["a"]).toBeUndefined();
    expect(after.itineraries["a"]).toBeUndefined();
  });

  it("deletes its votes and must-dos", () => {
    expect(Object.keys(after.votes)).toEqual([voteKey("b", "p1", "Aman")]);
    expect(after.mustDos).toEqual([voteKey("b", "p2", "Aman")]);
  });

  it("leaves the other trip completely alone", () => {
    expect(after.trips["b"]).toBeDefined();
    expect(after.chats["b"]).toBeDefined();
  });

  it("returns you to the dashboard if you were looking at it", () => {
    const viewing: AppState = { ...loaded(), view: { kind: "trip", tripId: "a" } };
    expect(reducer(viewing, { type: "trip/deleted", tripId: "a" }).view).toEqual({
      kind: "dashboard",
    });
  });

  it("leaves the view alone if you were looking at another trip", () => {
    const viewing: AppState = { ...loaded(), view: { kind: "trip", tripId: "b" } };
    expect(reducer(viewing, { type: "trip/deleted", tripId: "b" }).view).toEqual({
      kind: "dashboard",
    });
    expect(reducer(viewing, { type: "trip/deleted", tripId: "a" }).view).toEqual({
      kind: "trip",
      tripId: "b",
    });
  });

  it("does nothing harmful for a trip that is not there", () => {
    const before = loaded();
    const next = reducer(before, { type: "trip/deleted", tripId: "ghost" });
    expect(Object.keys(next.trips).sort()).toEqual(["a", "b"]);
    expect(next.tripOrder).toEqual(["a", "b"]);
  });
});
