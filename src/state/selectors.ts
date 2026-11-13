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

/**
 * Who you are, for the trip you are looking at.
 *
 * There is no login. You say which of the trip's people you are, and the app
 * shows that person's view. If you have not said, or the person you named is
 * not on this trip, it falls back to the trip's host so nothing is blank.
 */
export function currentUserName(state: AppState, trip?: Trip | null): string {
  const people = trip?.participants ?? [];

  if (state.identity && people.some((p) => p.name === state.identity)) {
    return state.identity;
  }
  if (people.length > 0) {
    return (people.find((p) => p.role === "host") ?? people[0]!).name;
  }
  return state.identity ?? "there";
}

/** Whether the person you are acting as created this trip. Host actions are
 *  gated on this rather than on a separate switch. */
export function isHost(state: AppState, trip?: Trip | null): boolean {
  if (!trip) return true;
  const me = currentUserName(state, trip);
  return trip.participants.some((p) => p.name === me && p.role === "host");
}

/** Everyone you could say you are, on this trip. */
export function selectablePeople(trip?: Trip | null): Trip["participants"] {
  return trip?.participants ?? [];
}
