import { describe, it, expect } from "vitest";
import { reducer, applyAction, initialState } from "../reducer";
import type { AppState } from "../types";
import type { Trip } from "../../types/domain";

function makeTrip(id: string, overrides: Partial<Trip> = {}): Trip {
  return {
    id,
    name: `Trip ${id}`,
    destination: { name: "Goa", label: "Goa, India", lat: 15.4909, lon: 73.8278, source: "offline" },
    dateLabel: "Dates to be set",
    phase: "invite",
    participants: [{ id: "p-host", name: "Aman", role: "host" }],
    imageUrl: "https://example.test/img.jpg",
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

const hydrated: AppState = { ...initialState, hydrated: true };

describe("reducer", () => {
  it("adds a created trip and opens it", () => {
    const trip = makeTrip("t1");
    const next = reducer(hydrated, { type: "trip/created", trip });

    expect(next.trips["t1"]).toEqual(trip);
    expect(next.tripOrder).toEqual(["t1"]);
    expect(next.view).toEqual({ kind: "trip", tripId: "t1" });
  });

  it("floats an updated trip to the front of the order", () => {
    let state = reducer(hydrated, { type: "trip/created", trip: makeTrip("t1") });
    state = reducer(state, { type: "trip/created", trip: makeTrip("t2") });
    expect(state.tripOrder).toEqual(["t2", "t1"]);

    state = applyAction(state, { type: "trip/phaseSet", tripId: "t1", phase: "brainstorm" }, 2000);
    expect(state.tripOrder).toEqual(["t1", "t2"]);
    expect(state.trips["t1"]?.phase).toBe("brainstorm");
    expect(state.trips["t1"]?.updatedAt).toBe(2000);
  });

  it("ignores updates to an unknown trip rather than creating a partial one", () => {
    const next = reducer(hydrated, { type: "trip/phaseSet", tripId: "ghost", phase: "import" });
    expect(next).toBe(hydrated);
    expect(next.trips["ghost"]).toBeUndefined();
  });

  it("refuses to open a trip that does not exist", () => {
    const next = reducer(hydrated, { type: "view/trip", tripId: "ghost" });
    expect(next.view).toEqual({ kind: "dashboard" });
  });

  it("does not add the same participant twice", () => {
    let state = reducer(hydrated, { type: "trip/created", trip: makeTrip("t1") });
    state = reducer(state, { type: "trip/participantAdded", tripId: "t1", name: "Kiran" });
    state = reducer(state, { type: "trip/participantAdded", tripId: "t1", name: "Kiran" });

    const names = state.trips["t1"]?.participants.map((p) => p.name);
    expect(names).toEqual(["Aman", "Kiran"]);
  });

  it("remembers who you say you are", () => {
    const asVijay = reducer(hydrated, { type: "identity/set", name: "Vijay" });
    expect(asVijay.identity).toBe("Vijay");
    expect(reducer(asVijay, { type: "identity/set", name: "Diksha" }).identity).toBe("Diksha");
  });

  it("treats a blank name as nobody, rather than an empty person", () => {
    expect(reducer(hydrated, { type: "identity/set", name: "   " }).identity).toBeNull();
  });

  it("replaces state on hydrate and marks itself hydrated", () => {
    const trip = makeTrip("t9");
    const next = reducer(initialState, {
      type: "hydrated",
      trips: { t9: trip },
      tripOrder: ["t9"],
      identity: "Kiran",
      chats: {},
      extractions: {},
      plans: {},
    });

    expect(next.hydrated).toBe(true);
    expect(next.identity).toBe("Kiran");
    expect(next.tripOrder).toEqual(["t9"]);
  });

  it("never mutates the state it was given", () => {
    const state = reducer(hydrated, { type: "trip/created", trip: makeTrip("t1") });
    const snapshot = structuredClone(state);
    applyAction(state, { type: "trip/phaseSet", tripId: "t1", phase: "preferences" }, 5000);
    expect(state).toEqual(snapshot);
  });
});

describe("chat import", () => {
  const chatRow = {
    tripId: "t1",
    fileName: "chat.txt",
    importedAt: 5000,
    chat: {
      messages: [],
      participants: ["Aman", "Diksha", "Kiran", "Vijay"],
      format: "bracketed" as const,
      systemLineCount: 0,
    },
  };

  it("stores the chat and adds the people it found", () => {
    let state = reducer(hydrated, { type: "trip/created", trip: makeTrip("t1") });
    state = applyAction(state, { type: "chat/imported", tripId: "t1", row: chatRow }, 5000);

    expect(state.chats["t1"]?.fileName).toBe("chat.txt");
    expect(state.trips["t1"]?.participants.map((p) => p.name)).toEqual([
      "Aman",
      "Diksha",
      "Kiran",
      "Vijay",
    ]);
  });

  it("never promotes someone from the chat to host", () => {
    let state = reducer(hydrated, { type: "trip/created", trip: makeTrip("t1") });
    state = applyAction(state, { type: "chat/imported", tripId: "t1", row: chatRow }, 5000);

    const hosts = state.trips["t1"]?.participants.filter((p) => p.role === "host");
    expect(hosts).toHaveLength(1);
    expect(hosts?.[0]?.name).toBe("Aman");
  });

  it("does not duplicate people on a re-import", () => {
    let state = reducer(hydrated, { type: "trip/created", trip: makeTrip("t1") });
    state = applyAction(state, { type: "chat/imported", tripId: "t1", row: chatRow }, 5000);
    state = applyAction(state, { type: "chat/imported", tripId: "t1", row: chatRow }, 6000);

    expect(state.trips["t1"]?.participants).toHaveLength(4);
  });

  it("clears a chat without touching the trip", () => {
    let state = reducer(hydrated, { type: "trip/created", trip: makeTrip("t1") });
    state = applyAction(state, { type: "chat/imported", tripId: "t1", row: chatRow }, 5000);
    state = reducer(state, { type: "chat/cleared", tripId: "t1" });

    expect(state.chats["t1"]).toBeUndefined();
    expect(state.trips["t1"]).toBeDefined();
  });
});
