/** Deterministic geography. No model is allowed to produce these numbers. */

export function haversineKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Straight-line distance inflated by a road-winding factor, then divided by an
 * average road speed. This is an ESTIMATE and every surface that shows it says
 * so -- the spec forbids presenting an estimate as a confirmed travel time.
 * Replacing this with the Google Routes API means changing this function only.
 */
const ROAD_WINDING_FACTOR = 1.35;
const AVG_SPEED_KMH = 28;

export function estimateTravelMinutes(
  a: { lat: number; lon: number } | null,
  b: { lat: number; lon: number } | null,
): number | null {
  if (!a || !b) return null;
  const km = haversineKm(a, b) * ROAD_WINDING_FACTOR;
  const minutes = (km / AVG_SPEED_KMH) * 60;
  // A local hop is never instant; floor it at 5 minutes.
  return Math.max(5, Math.round(minutes / 5) * 5);
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function toHHMM(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
