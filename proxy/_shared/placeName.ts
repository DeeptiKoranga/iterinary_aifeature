/** Comparing place names.
 *
 *  Geoapify returns the same venue spelled differently — "Cafe Coffee Day"
 *  and "Café Coffee Day" came back as two cards. Lowercasing alone does not
 *  catch that, because the accented é is a different character.
 */

/** Lowercased, accent-stripped, punctuation-free, single-spaced. */
export function normaliseName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    // Apostrophes vanish rather than becoming spaces, so "Dylan's" and
    // "Dylans" match instead of splitting into "dylan s".
    .replace(/['\u2018\u2019]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const EARTH_KM = 6371;

function metresApart(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLon / 2) ** 2 * Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat));
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h)) * 1000;
}

/** Two entries are the same venue when the name matches and they are close
 *  enough to be one building. A chain has real branches across a town, and
 *  those are different places worth showing separately — so distance decides,
 *  not the name alone. */
export const SAME_PLACE_METRES = 200;

export function isSamePlace(
  a: { name: string; lat: number; lon: number },
  b: { name: string; lat: number; lon: number },
): boolean {
  if (normaliseName(a.name) !== normaliseName(b.name)) return false;
  return metresApart(a, b) <= SAME_PLACE_METRES;
}

/** Keeps the first of each venue, preserving order. */
export function dedupePlaces<T extends { name: string; lat: number; lon: number }>(
  places: T[],
): T[] {
  const kept: T[] = [];
  for (const place of places) {
    if (!kept.some((k) => isSamePlace(k, place))) kept.push(place);
  }
  return kept;
}

export { metresApart };


/**
 * How many outlets of one chain are worth recommending.
 *
 * Mussoorie's Mall Road has three Cafe Coffee Days, 592 m and 670 m apart.
 * They are genuinely different places, so proximity will not collapse them —
 * but three identical cards crowd out somewhere the group has not seen. One
 * is enough; the slots are better spent on variety.
 */
export const MAX_PER_CHAIN = 1;

export function limitChains<T extends { name: string }>(
  places: T[],
  max = MAX_PER_CHAIN,
): T[] {
  const seen = new Map<string, number>();
  const kept: T[] = [];

  for (const place of places) {
    const key = normaliseName(place.name);
    const count = seen.get(key) ?? 0;
    if (count >= max) continue;
    seen.set(key, count + 1);
    kept.push(place);
  }

  return kept;
}
