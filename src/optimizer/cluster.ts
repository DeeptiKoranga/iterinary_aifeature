import { haversineKm } from "../routing/haversine";
import { legBetween, type TravelMatrix } from "../routing/matrix";
import type { CandidateActivity } from "./types";

/** Stage 3 — geography.
 *
 *  Grouping nearby stops and ordering them well is what turns a list of
 *  places into a day that does not criss-cross a hill station twice.
 */

export interface Cluster {
  id: number;
  activities: CandidateActivity[];
  centre: { lat: number; lon: number };
}

/** Greedy radius clustering. Deterministic given a stable input order. */
export function clusterActivities(
  activities: CandidateActivity[],
  radiusKm = 4,
): Cluster[] {
  const clusters: Cluster[] = [];

  const ordered = [...activities].sort((a, b) =>
    a.place.id < b.place.id ? -1 : a.place.id > b.place.id ? 1 : 0,
  );

  for (const activity of ordered) {
    const point = { lat: activity.place.lat, lon: activity.place.lon };
    const near = clusters.find((c) => haversineKm(c.centre, point) <= radiusKm);

    if (near) {
      near.activities.push(activity);
      const n = near.activities.length;
      near.centre = {
        lat: near.centre.lat + (point.lat - near.centre.lat) / n,
        lon: near.centre.lon + (point.lon - near.centre.lon) / n,
      };
    } else {
      clusters.push({ id: clusters.length, activities: [activity], centre: point });
    }
  }

  return clusters;
}

/** Nearest-neighbour tour from a start node, then 2-opt. With at most a
 *  handful of stops per day this is exact in practice and runs instantly. */
export function orderStops(
  startId: string,
  stopIds: string[],
  matrix: TravelMatrix,
): string[] {
  if (stopIds.length <= 1) return [...stopIds];

  const remaining = new Set(stopIds);
  const tour: string[] = [];
  let current = startId;

  while (remaining.size > 0) {
    let best: string | null = null;
    let bestMin = Number.POSITIVE_INFINITY;

    for (const id of remaining) {
      const min = legBetween(matrix, current, id).min;
      // Ties broken by id so the result is stable, not arbitrary.
      if (min < bestMin || (min === bestMin && best !== null && id < best)) {
        best = id;
        bestMin = min;
      }
    }

    if (!best) break;
    tour.push(best);
    remaining.delete(best);
    current = best;
  }

  return twoOpt(startId, tour, matrix);
}

function tourMinutes(startId: string, tour: string[], matrix: TravelMatrix): number {
  let total = 0;
  let prev = startId;
  for (const id of tour) {
    total += legBetween(matrix, prev, id).min;
    prev = id;
  }
  return total;
}

/** Removes crossings by reversing segments while that shortens the tour. */
export function twoOpt(startId: string, tour: string[], matrix: TravelMatrix): string[] {
  if (tour.length < 3) return tour;

  let best = [...tour];
  let bestCost = tourMinutes(startId, best, matrix);
  let improved = true;
  let guard = 0;

  while (improved && guard < 50) {
    improved = false;
    guard += 1;

    for (let i = 0; i < best.length - 1; i += 1) {
      for (let k = i + 1; k < best.length; k += 1) {
        const candidate = [
          ...best.slice(0, i),
          ...best.slice(i, k + 1).reverse(),
          ...best.slice(k + 1),
        ];
        const cost = tourMinutes(startId, candidate, matrix);
        if (cost < bestCost) {
          best = candidate;
          bestCost = cost;
          improved = true;
        }
      }
    }
  }

  return best;
}
