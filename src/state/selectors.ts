import type { AppState } from "./types";
import type { Trip } from "../types/domain";

export function currentTrips(state: AppState): Trip[] {
  return state.tripOrder
    .map((id) => state.trips[id])
    .filter((t): t is Trip => t !== undefined && t.phase !== "complete");
}

export function activeTrip(state: AppState): Trip | null {
  if (state.view.kind !== "trip") return null;
  return state.trips[state.view.tripId] ?? null;
}

/** The name shown in the header and greeting for the simulated identity. */
export function currentUserName(state: AppState): string {
  return state.role === "host" ? "Aman" : "Kiran";
}
