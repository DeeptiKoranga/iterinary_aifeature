import { roadKm, type Point } from "./haversine";
import { FALLBACK_KMH } from "../types/logistics";
import type { Transport } from "../types/logistics";

export interface Leg {
  min: number;
  km: number;
  /** "api" when a routing service supplied it, "estimated" when it came from
   *  straight-line distance. Surfaced so the UI never implies more precision
   *  than it has. */
  source: "api" | "estimated";
}

export type TravelMatrix = Record<string, Record<string, Leg>>;

export interface MatrixNode extends Point {
  id: string;
}

/** Builds a matrix from straight-line distance. Always available, needs no
 *  network, and gives the optimizer something to work with offline. */
export function estimateMatrix(nodes: MatrixNode[], transport: Transport): TravelMatrix {
  const kmh = FALLBACK_KMH[transport];
  const matrix: TravelMatrix = {};

  for (const from of nodes) {
    matrix[from.id] = {};
    for (const to of nodes) {
      if (from.id === to.id) {
        matrix[from.id]![to.id] = { min: 0, km: 0, source: "estimated" };
        continue;
      }
      const km = roadKm(from, to);
      matrix[from.id]![to.id] = {
        km: Math.round(km * 10) / 10,
        min: Math.max(1, Math.round((km / kmh) * 60)),
        source: "estimated",
      };
    }
  }

  return matrix;
}

export function legBetween(matrix: TravelMatrix, fromId: string, toId: string): Leg {
  return matrix[fromId]?.[toId] ?? { min: 0, km: 0, source: "estimated" };
}

/**
 * Fetches a real matrix through the proxy, falling back to estimates.
 *
 * Geoapify prices a matrix as `max(sources,targets) × min(sources,targets,10)`,
 * so a 13-stop matrix costs 130 credits of 3,000/day. That is why the caller
 * passes the shortlist rather than every candidate.
 */
export async function fetchMatrix(
  nodes: MatrixNode[],
  transport: Transport,
  fetchImpl: typeof fetch = fetch,
): Promise<TravelMatrix> {
  if (nodes.length < 2) return estimateMatrix(nodes, transport);

  try {
    const res = await fetchImpl("/api/matrix", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nodes, mode: transport }),
    });
    const body = (await res.json()) as { ok?: boolean; matrix?: TravelMatrix };
    if (body.ok && body.matrix) return body.matrix;
  } catch {
    // Fall through.
  }

  return estimateMatrix(nodes, transport);
}
