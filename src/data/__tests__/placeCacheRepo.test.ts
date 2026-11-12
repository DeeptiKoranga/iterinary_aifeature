import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { JoviDatabase } from "../db";
import {
  makePlaceCacheRepo,
  cacheKey,
  fingerprintNames,
  destinationKey,
  PLACE_TTL_MS,
} from "../repositories/placeCacheRepo";
import type { Place } from "../../types/place";

const CENTRE = { lat: 30.4599, lon: 78.0664 };
const place: Place = {
  id: "kempty-falls@30.4904,78.0396",
  name: "Kempty Falls",
  lat: 30.4904,
  lon: 78.0396,
  category: "place",
  source: "chat",
};

let repo: ReturnType<typeof makePlaceCacheRepo>;

beforeEach(async () => {
  const db = new JoviDatabase(`jovi-pc-${Math.random().toString(36).slice(2)}`);
  repo = makePlaceCacheRepo(db);
  await repo.clear();
});

describe("fingerprintNames", () => {
  it("ignores order, case and whitespace, so re-queries hit the cache", () => {
    expect(fingerprintNames(["Kempty Falls", "Lal Tibba"])).toBe(
      fingerprintNames([" lal tibba ", "KEMPTY FALLS"]),
    );
  });

  it("changes when the set of names changes", () => {
    expect(fingerprintNames(["Kempty Falls"])).not.toBe(
      fingerprintNames(["Kempty Falls", "Lal Tibba"]),
    );
  });
});

describe("destinationKey", () => {
  it("rounds, so nearby trips to one town share a cache entry", () => {
    expect(destinationKey({ lat: 30.4599, lon: 78.0664 })).toBe(
      destinationKey({ lat: 30.4612, lon: 78.0671 }),
    );
  });
});

describe("placeCacheRepo", () => {
  it("returns null for a key it has never seen", async () => {
    expect(await repo.get("nothing")).toBeNull();
  });

  it("round-trips a discovery result", async () => {
    const key = cacheKey(CENTRE, fingerprintNames(["Kempty Falls"]));
    await repo.put(key, CENTRE, { places: [place], rejected: [{ name: "Nowhere", reason: "not found" }] });

    const hit = await repo.get(key);
    expect(hit?.places[0]?.name).toBe("Kempty Falls");
    expect(hit?.rejected[0]?.reason).toBe("not found");
  });

  it("treats an entry past its TTL as a miss", async () => {
    const key = cacheKey(CENTRE, "abc");
    await repo.put(key, CENTRE, { places: [place], rejected: [] }, 1000);

    expect(await repo.get(key, 1000 + PLACE_TTL_MS - 1)).not.toBeNull();
    expect(await repo.get(key, 1000 + PLACE_TTL_MS + 1)).toBeNull();
  });
});
