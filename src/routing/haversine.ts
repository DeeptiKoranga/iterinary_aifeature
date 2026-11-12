export interface Point {
  lat: number;
  lon: number;
}

/** Great-circle distance in kilometres. */
export function haversineKm(a: Point, b: Point): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Roads are not straight lines. 1.4 is the usual rule of thumb for hill and
 *  city road networks, and it is only ever used when the real routing matrix
 *  is unavailable — which is the difference between a degraded demo and a
 *  broken one. */
export const ROAD_FACTOR = 1.4;

export function roadKm(a: Point, b: Point): number {
  return haversineKm(a, b) * ROAD_FACTOR;
}
