import { db, type JoviDatabase, type PlaceCacheRow } from "../db";
import type { DiscoveryResult } from "../../types/place";

/** Place data does not move, so the TTL is long. It exists only so a cache
 *  from months ago eventually refreshes, not to force re-fetching. */
export const PLACE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Rounded coordinates, so two trips to the same town share a cache entry. */
export function destinationKey(centre: { lat: number; lon: number }): string {
  return `${centre.lat.toFixed(2)},${centre.lon.toFixed(2)}`;
}

export function cacheKey(centre: { lat: number; lon: number }, namesFingerprint: string): string {
  return `${destinationKey(centre)}:${namesFingerprint}`;
}

/** Order-insensitive fingerprint, so the same names in a different order are
 *  a cache hit rather than a fresh round of geocoding credits. */
export function fingerprintNames(names: string[]): string {
  if (names.length === 0) return "none";
  const normalised = [...new Set(names.map((n) => n.trim().toLowerCase()))].sort();
  let hash = 0;
  for (const ch of normalised.join("|")) {
    hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  }
  return Math.abs(hash).toString(36);
}

export function makePlaceCacheRepo(database: JoviDatabase = db) {
  return {
    async get(key: string, now = Date.now()): Promise<DiscoveryResult | null> {
      const row = await database.placeCache.get(key);
      if (!row) return null;
      if (now - row.fetchedAt > PLACE_TTL_MS) return null;
      return { places: row.places, rejected: row.rejected };
    },

    async put(
      key: string,
      centre: { lat: number; lon: number },
      result: DiscoveryResult,
      now = Date.now(),
    ): Promise<void> {
      const row: PlaceCacheRow = {
        key,
        destinationKey: destinationKey(centre),
        fetchedAt: now,
        places: result.places,
        rejected: result.rejected,
      };
      await database.placeCache.put(row);
    },

    async clear(): Promise<void> {
      await database.placeCache.clear();
    },
  };
}

export const placeCacheRepo = makePlaceCacheRepo();
