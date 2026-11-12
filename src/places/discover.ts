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

  const cafeTask = placesByCategory(CAFE_CATEGORIES, centre)
    .then((raw) =>
      raw.filter(isUsablePlace).map((r) => normalise(r, "cafe", "category")),
    )
    .catch(() => [] as Place[]);

  const namedTasks = namedPlaces.map(async ({ names, source }) => {
    const usable = dropDestinationItself(names, destinationName);
    if (usable.length === 0) return [] as Place[];
    try {
      const result = await resolveNames(usable, centre);
      rejected.push(...result.rejected);
      return result.places
        .filter(isUsablePlace)
        .map((r) => normalise(r, categoriseByTags(r.categories), source));
    } catch {
      return [] as Place[];
    }
  });

  const [cafes, ...named] = await Promise.all([cafeTask, ...namedTasks]);
  groups.push(cafes ?? [], ...named);

  return { places: mergePlaces(...groups), rejected };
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

/** Best-effort category from Geoapify tags. Named sources rarely carry useful
 *  tags, so anything uncertain becomes a "place" rather than guessing. */
function categoriseByTags(tags: string[] | undefined): Place["category"] {
  if (!tags) return "place";
  if (tags.some((t) => t.startsWith("catering.cafe"))) return "cafe";
  if (tags.some((t) => t.startsWith("entertainment") || t.startsWith("sport") || t.startsWith("leisure")))
    return "activity";
  return "place";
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
