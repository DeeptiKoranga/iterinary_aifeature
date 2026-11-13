import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { JoviDatabase } from "../db";
import { makeTripRepo } from "../repositories/tripRepo";
import type { Trip } from "../../types/domain";

function makeTrip(id: string, updatedAt = 1000): Trip {
  return {
    id,
    name: `Trip ${id}`,
    destination: { name: "Goa", label: "Goa, India", lat: 15.4909, lon: 73.8278, source: "offline" },
    dateLabel: "Dates to be set",
    phase: "invite",
    participants: [{ id: "p-host", name: "Aman", role: "host" }],
    imageUrl: "https://example.test/img.jpg",
    createdAt: 1000,
    updatedAt,
  };
}

let db: JoviDatabase;
let repo: ReturnType<typeof makeTripRepo>;

beforeEach(async () => {
  db = new JoviDatabase(`jovi-test-${Math.random().toString(36).slice(2)}`);
  repo = makeTripRepo(db);
  await repo.clear();
});

describe("tripRepo", () => {
  it("returns empty state on a fresh database", async () => {
    const loaded = await repo.load();
    expect(loaded.trips).toEqual({});
    expect(loaded.tripOrder).toEqual([]);
    expect(loaded.identity).toBeNull();
  });

  it("round-trips trips, order and role", async () => {
    await repo.save({
      trips: { a: makeTrip("a"), b: makeTrip("b") },
      tripOrder: ["b", "a"],
      identity: "Kiran",
      chats: {},
      extractions: {},
      plans: {},
    });

    const loaded = await repo.load();
    expect(Object.keys(loaded.trips).sort()).toEqual(["a", "b"]);
    expect(loaded.tripOrder).toEqual(["b", "a"]);
    expect(loaded.identity).toBe("Kiran");
    expect(loaded.trips["a"]?.destination.lat).toBeCloseTo(15.4909);
  });

  it("appends trips missing from a stale order instead of losing them", async () => {
    await repo.save({ trips: { a: makeTrip("a", 100) }, tripOrder: ["a"], identity: "Aman", chats: {}, extractions: {}, plans: {} });
    // Simulate an interrupted write: trip stored, order not updated.
    await db.trips.put(makeTrip("b", 500));

    const loaded = await repo.load();
    expect(loaded.tripOrder).toEqual(["a", "b"]);
  });

  it("deletes trips that are no longer in state", async () => {
    await repo.save({
      trips: { a: makeTrip("a"), b: makeTrip("b") },
      tripOrder: ["a", "b"],
      identity: "Aman",
      chats: {},
      extractions: {},
      plans: {},
    });
    await repo.save({ trips: { a: makeTrip("a") }, tripOrder: ["a"], identity: "Aman", chats: {}, extractions: {}, plans: {} });

    const loaded = await repo.load();
    expect(Object.keys(loaded.trips)).toEqual(["a"]);
  });

  it("ignores a stored identity that is not a usable name", async () => {
    await repo.save({ trips: {}, tripOrder: [], identity: "Kiran", chats: {}, extractions: {}, plans: {} });
    await db.meta.put({ key: "identity", value: "   " });

    expect((await repo.load()).identity).toBeNull();
  });
});

describe("tripRepo — chats (schema v2)", () => {
  const row = {
    tripId: "a",
    fileName: "chat.txt",
    importedAt: 5000,
    chat: {
      messages: [
        { i: 0, author: "Aman", ts: "12/11/26, 7:10:02 PM", text: "Hello", at: 1, hasMedia: false },
      ],
      participants: ["Aman", "Kiran"],
      format: "bracketed" as const,
      systemLineCount: 1,
    },
  };

  it("round-trips an imported chat alongside its trip", async () => {
    await repo.save({ trips: { a: makeTrip("a") }, tripOrder: ["a"], identity: "Aman", chats: { a: row }, extractions: {}, plans: {} });

    const loaded = await repo.load();
    expect(loaded.chats["a"]?.fileName).toBe("chat.txt");
    expect(loaded.chats["a"]?.chat.messages[0]?.text).toBe("Hello");
    expect(loaded.chats["a"]?.chat.participants).toEqual(["Aman", "Kiran"]);
  });

  it("removes a chat that is no longer in state", async () => {
    await repo.save({ trips: { a: makeTrip("a") }, tripOrder: ["a"], identity: "Aman", chats: { a: row }, extractions: {}, plans: {} });
    await repo.save({ trips: { a: makeTrip("a") }, tripOrder: ["a"], identity: "Aman", chats: {}, extractions: {}, plans: {} });

    expect((await repo.load()).chats).toEqual({});
  });
});

describe("tripRepo — a missing slice must not lose everything", () => {
  it("saves the trips it has even when a newer slice is absent", async () => {
    // Shape a stale caller might pass after an upgrade.
    const partial = { trips: { a: makeTrip("a") }, tripOrder: ["a"], identity: "Aman" };
    await repo.save(partial as never);

    const loaded = await repo.load();
    expect(Object.keys(loaded.trips)).toEqual(["a"]);
  });
});
