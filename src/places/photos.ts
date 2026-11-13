import type { Place } from "../types/place";

/** Fetching place photographs, and remembering them.
 *
 *  Wikimedia rate-limits anonymous callers after roughly ten rapid requests,
 *  so photos are fetched once per set of places and then cached with them.
 *  Nothing here is on a render path.
 */

export interface PlacePhoto {
  query: string;
  url: string;
  attribution: string;
}

export async function fetchPhotos(
  names: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<Map<string, PlacePhoto>> {
  const byName = new Map<string, PlacePhoto>();
  if (names.length === 0) return byName;

  try {
    const res = await fetchImpl("/api/photos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ names }),
    });
    const body = (await res.json()) as { ok?: boolean; photos?: PlacePhoto[] };
    for (const photo of body.photos ?? []) {
      byName.set(photo.query.toLowerCase(), photo);
    }
  } catch {
    // No photos is a normal state, not an error. Cards fall back to their
    // category placeholder.
  }

  return byName;
}

/**
 * Adds photographs to places that have one.
 *
 * Only landmarks are worth asking about: Wikimedia has no café coverage, and
 * asking anyway spends the rate limit on requests that cannot succeed.
 */
export async function withPhotos(
  places: Place[],
  fetchImpl: typeof fetch = fetch,
): Promise<Place[]> {
  const worthAsking = places.filter((p) => p.category !== "cafe");
  if (worthAsking.length === 0) return places;

  const photos = await fetchPhotos(
    worthAsking.map((p) => p.name),
    fetchImpl,
  );
  if (photos.size === 0) return places;

  return places.map((place) => {
    const photo = photos.get(place.name.toLowerCase());
    if (!photo) return place;
    return { ...place, photoUrl: photo.url, photoAttribution: photo.attribution };
  });
}
