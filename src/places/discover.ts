import { geocode, placesByCategory, resolveNames } from "./client";
import { isUsablePlace, mergePlaces, normalise } from "./normalize";
import { GAZETTEER, FALLBACK_IMAGE } from "./gazetteer";
import type { DiscoveryResult, Place } from "../types/place";
import type { Destination } from "../types/domain";
import type { GeocodeResult } from "./geocode";

/** Categories that the M4 benchmark showed OSM tags reliably. Attractions are
 *  deliberately absent: category search returns statues and administrative
 *  buildings for them, so they come from named sources instead. */
const CAFE_CATEGORIES = "catering.cafe";

/**
 * Builds the candidate set from the three sources the M4 evidence supports.
 *
 * `namedPlaces` are names the group mentioned in their chat (highest signal,
 * free) plus, from M5, names the model proposes. Both are verified by the
 * geocoder before they become candidates, so neither can introduce a place
 * that does not exist.
 */
export async function discoverPlaces(
  centre: { lat: number; lon: number },
  namedPlaces: { names: string[]; source: "chat" | "proposed" }[] = [],
  destinationName?: string,
): Promise<DiscoveryResult> {
  const groups: Place[][] = [];
  const rejected: DiscoveryResult["rejected"] = [];
  const errors: unknown[] = [];

  const cafeTask = placesByCategory(CAFE_CATEGORIES, centre)
    .then((raw) =>
      raw.filter(isUsablePlace).map((r) => normalise(r, "cafe", "category")),
    )
    .catch((err: unknown) => { errors.push(err); return [] as Place[]; });

  const namedTasks = namedPlaces.map(async ({ names, source }) => {
    const usable = dropDestinationItself(names, destinationName);
    if (usable.length === 0) return [] as Place[];
    try {
      const result = await resolveNames(usable, centre);
      rejected.push(...result.rejected);
      for (const place of result.places) {
        if (!isUsablePlace(place)) rejected.push({ name: place.query ?? place.name, reason: "map match needs review" });
      }
      return result.places
        .filter(isUsablePlace)
        .map((r) => normalise(r, "place", source));
    } catch (err) {
      errors.push(err);
      return [] as Place[];
    }
  });

  const [cafes, ...named] = await Promise.all([cafeTask, ...namedTasks]);
  groups.push(cafes ?? [], ...named);

  const places = mergePlaces(...groups);
  if (places.length === 0 && errors.length > 0) throw errors[0];
  return { places, rejected };
}

/** The group names their destination constantly ("our Mussoorie trip"), and
 *  extraction picks it up. Geocoding it returns the town itself, which then
 *  appears as something to do. Dropping it here keeps that out of the plan. */
export function dropDestinationItself(names: string[], destination?: string): string[] {
  if (!destination) return names;
  const d = destination.trim().toLowerCase();
  return names.filter((n) => {
    const name = n.trim().toLowerCase();
    return name !== d && name !== `${d} city` && name !== `${d} town`;
  });
}

/**
 * Resolves a destination through the proxy, falling back to the bundled list.
 *
 * The fallback matters twice: it keeps trip creation working with no network,
 * and it keeps a live demo alive if the daily quota runs out.
 */
export async function resolveDestination(query: string): Promise<GeocodeResult> {
  const trimmed = query.trim();
  if (!trimmed) return offlineResult(trimmed);

  /** Place names are not unique across the world: "Kochi" is a city in Kerala
   *  and a prefecture in Japan, and the geocoder picked Japan. When a name
   *  exactly matches a curated entry, that reading wins — anything else still
   *  goes to the geocoder, so open destination input is unaffected. */
  const curated = GAZETTEER.find((e) => e.name.toLowerCase() === trimmed.toLowerCase());
  if (curated) return offlineResult(trimmed);

  try {
    const raw = await geocode(trimmed);
    if (raw) {
      return {
        destination: {
          name: raw.name,
          ...(raw.address ? { label: raw.address } : {}),
          lat: raw.lat,
          lon: raw.lon,
          source: "api",
        },
        imageUrl: imageFor(raw.name),
      };
    }
  } catch {
    // Fall through to the offline list.
  }

  return offlineResult(trimmed);
}

function offlineResult(query: string): GeocodeResult {
  const q = query.toLowerCase();
  const entry = GAZETTEER.find(
    (e) => e.name.toLowerCase() === q || e.name.toLowerCase().startsWith(q),
  );

  if (entry) {
    return {
      destination: {
        name: entry.name,
        label: entry.label,
        lat: entry.lat,
        lon: entry.lon,
        source: "offline",
      },
      imageUrl: entry.imageUrl,
    };
  }

  const destination: Destination = { name: query, source: "pending" };
  return { destination, imageUrl: FALLBACK_IMAGE };
}

function imageFor(name: string): string {
  const entry = GAZETTEER.find((e) => name.toLowerCase().includes(e.name.toLowerCase()));
  return entry?.imageUrl ?? FALLBACK_IMAGE;
}
