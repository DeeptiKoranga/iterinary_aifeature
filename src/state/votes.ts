import type { Vote } from "./types";

/** Votes are per person.
 *
 *  They used to be keyed by trip and place alone, so everyone shared one set
 *  and the cards showed avatars for a choice nobody individually owned. With
 *  real profiles that is visibly wrong, and it also meant the optimizer's
 *  vote strength treated one tap as the whole group agreeing.
 */
export function voteKey(tripId: string, placeId: string, person: string): string {
  return `${tripId}|${placeId}|${person}`;
}

export function voteOf(
  votes: Record<string, Vote>,
  tripId: string,
  placeId: string,
  person: string,
): Vote | undefined {
  return votes[voteKey(tripId, placeId, person)];
}

/** Everyone who voted a given way on a place. */
export function votersFor(
  votes: Record<string, Vote>,
  tripId: string,
  placeId: string,
  vote: Vote,
): string[] {
  const prefix = `${tripId}|${placeId}|`;
  return Object.entries(votes)
    .filter(([key, v]) => key.startsWith(prefix) && v === vote)
    .map(([key]) => key.slice(prefix.length))
    .sort();
}

export interface VoteTally {
  in: string[];
  maybe: string[];
  skip: string[];
}

export function tallyFor(
  votes: Record<string, Vote>,
  tripId: string,
  placeId: string,
): VoteTally {
  return {
    in: votersFor(votes, tripId, placeId, "in"),
    maybe: votersFor(votes, tripId, placeId, "maybe"),
    skip: votersFor(votes, tripId, placeId, "skip"),
  };
}

/** How many of the group have said anything at all about this place. */
export function votedCount(
  votes: Record<string, Vote>,
  tripId: string,
  placeId: string,
): number {
  const t = tallyFor(votes, tripId, placeId);
  return t.in.length + t.maybe.length + t.skip.length;
}
