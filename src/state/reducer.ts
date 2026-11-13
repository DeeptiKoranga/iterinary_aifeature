import { cleanRecommendations } from "../places/recommendations";
import type { AppState, Action } from "./types";
import type { Trip } from "../types/domain";

export const initialState: AppState = {
  hydrated: false,
  identity: null,
  view: { kind: "dashboard" },
  trips: {},
  tripOrder: [],
  chats: {},
  extractions: {},
  recommendations: {},
  votes: {},
  mustDos: [],
  logistics: {},
  bookings: {},
  itineraries: {},
  pastTrips: [
    {
      id: "trip-jaipur",
      name: "Jaipur Trip",
      whenLabel: "February 2025",
      imageUrl:
        "https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=400&q=70",
    },
  ],
};

/** Applies a change to one trip, stamps updatedAt, and floats it to the top
 *  of the order. Returns state unchanged if the trip is unknown, so a stale
 *  action can never create a partial trip. */
function updateTrip(
  state: AppState,
  tripId: string,
  change: (trip: Trip) => Trip,
  now: number,
): AppState {
  const existing = state.trips[tripId];
  if (!existing) return state;

  const updated = { ...change(existing), updatedAt: now };

  return {
    ...state,
    trips: { ...state.trips, [tripId]: updated },
    tripOrder: [tripId, ...state.tripOrder.filter((id) => id !== tripId)],
  };
}

/** Deterministic core. `now` is injected so tests do not depend on the clock. */
/** Adds any chat participant the trip does not already know about. Names from
 *  the export are data, so they are added as members and never as a host. */
function mergeParticipants(trip: Trip, names: string[]): Trip["participants"] {
  const known = new Set(trip.participants.map((p) => p.name.toLowerCase()));
  const added = names
    .filter((n) => !known.has(n.toLowerCase()))
    .map((name) => ({
      id: `p-${name.toLowerCase().replace(/\s+/g, "-")}`,
      name,
      role: "member" as const,
    }));
  return added.length > 0 ? [...trip.participants, ...added] : trip.participants;
}

/** Changed preferences invalidate the suggestions and the plan built from them. */
function invalidatePlan(state: AppState, tripId: string): AppState {
  const { [tripId]: _recommendations, ...recommendations } = state.recommendations;
  const { [tripId]: _itinerary, ...itineraries } = state.itineraries;
  return { ...state, recommendations, itineraries };
}

export function applyAction(state: AppState, action: Action, now: number): AppState {
  switch (action.type) {
    case "hydrated":
      return {
        ...state,
        hydrated: true,
        trips: action.trips,
        tripOrder: action.tripOrder,
        identity: action.identity,
        chats: action.chats,
        extractions: action.extractions,
        recommendations: Object.fromEntries(
          Object.entries(action.plans)
            .filter(([, p]) => p.recommendations && (p.recommendations.recommendations.length > 0 || p.recommendations.rejectedSuggestions.length > 0))
            .map(([id, p]) => [id, cleanRecommendations(p.recommendations!, action.extractions[id]?.result.mentionedPlaces)]),
        ),
        votes: Object.assign(
          {},
          ...Object.values(action.plans).map((p) => p.votes ?? {}),
        ) as AppState["votes"],
        mustDos: Object.values(action.plans).flatMap((p) => p.mustDos ?? []),
        logistics: Object.fromEntries(
          Object.entries(action.plans)
            .filter(([, p]) => p.logistics)
            .map(([id, p]) => [id, p.logistics!]),
        ),
        bookings: Object.fromEntries(
          Object.entries(action.plans).map(([id, p]) => [id, p.bookings ?? []]),
        ),
        itineraries: Object.fromEntries(
          Object.entries(action.plans)
            .filter(([, p]) => p.itinerary)
            .map(([id, p]) => [id, p.itinerary!]),
        ),
      };

    case "identity/set":
      return { ...state, identity: action.name.trim() || null };

    case "view/dashboard":
      return { ...state, view: { kind: "dashboard" } };

    case "view/trip":
      return state.trips[action.tripId]
        ? { ...state, view: { kind: "trip", tripId: action.tripId } }
        : state;

    case "trip/created":
      return {
        ...state,
        trips: { ...state.trips, [action.trip.id]: action.trip },
        tripOrder: [action.trip.id, ...state.tripOrder.filter((id) => id !== action.trip.id)],
        view: { kind: "trip", tripId: action.trip.id },
      };

    case "trip/destinationResolved":
      return updateTrip(
        state,
        action.tripId,
        (trip) => ({ ...trip, destination: action.destination, imageUrl: action.imageUrl }),
        now,
      );

    case "trip/phaseSet":
      return updateTrip(state, action.tripId, (trip) => ({ ...trip, phase: action.phase }), now);

    case "trip/whatsappLinkSet":
      return updateTrip(
        state,
        action.tripId,
        (trip) => ({ ...trip, whatsappLink: action.link }),
        now,
      );

    case "trip/participantAdded":
      return updateTrip(
        state,
        action.tripId,
        (trip) =>
          trip.participants.some((p) => p.name === action.name)
            ? trip
            : {
                ...trip,
                participants: [
                  ...trip.participants,
                  {
                    id: `p-${action.name.toLowerCase().replace(/\s+/g, "-")}`,
                    name: action.name,
                    role: "member" as const,
                  },
                ],
              },
        now,
      );

    case "trip/deleted": {
      /** A trip and everything derived from it go together. Anything left
       *  behind would be data the user believes they deleted. */
      const { [action.tripId]: _trip, ...trips } = state.trips;
      const { [action.tripId]: _chat, ...chats } = state.chats;
      const { [action.tripId]: _extraction, ...extractions } = state.extractions;
      const { [action.tripId]: _recs, ...recommendations } = state.recommendations;
      const { [action.tripId]: _logistics, ...logistics } = state.logistics;
      const { [action.tripId]: _bookings, ...bookings } = state.bookings;
      const { [action.tripId]: _itinerary, ...itineraries } = state.itineraries;

      const prefix = `${action.tripId}|`;
      return {
        ...state,
        trips,
        chats,
        extractions,
        recommendations,
        logistics,
        bookings,
        itineraries,
        tripOrder: state.tripOrder.filter((id) => id !== action.tripId),
        votes: Object.fromEntries(
          Object.entries(state.votes).filter(([key]) => !key.startsWith(prefix)),
        ),
        mustDos: state.mustDos.filter((key) => !key.startsWith(prefix)),
        view: state.view.kind === "trip" && state.view.tripId === action.tripId
          ? { kind: "dashboard" }
          : state.view,
      };
    }

    case "chat/imported": {
      /** Importing the chat also advances the trip: the group has finished
       *  brainstorming, so the next step is reviewing preferences. A new file
       *  makes any earlier extraction stale, so it is dropped and re-run. */
      const { [action.tripId]: _stale, ...extractions } = state.extractions;
      const oldHost = state.trips[action.tripId]?.participants.find((p) => p.role === "host")?.name;
      const renaming = action.hostAs && oldHost && action.hostAs !== oldHost ? action.hostAs : null;

      const withChat = {
        ...invalidatePlan(state, action.tripId),
        chats: { ...state.chats, [action.tripId]: action.row },
        extractions,
        // Whoever was acting as the host is now known by their chat name.
        ...(renaming && state.identity === oldHost ? { identity: renaming } : {}),
      };
      return updateTrip(
        withChat,
        action.tripId,
        (trip) => {
          const renamed = renaming
            ? trip.participants
                .filter((p) => p.name !== renaming)
                .map((p) => (p.role === "host" ? { ...p, name: renaming } : p))
            : trip.participants;
          return {
            ...trip,
            participants: mergeParticipants({ ...trip, participants: renamed }, action.row.chat.participants),
          };
        },
        now,
      );
    }

    case "chat/cleared": {
      const { [action.tripId]: _removed, ...rest } = state.chats;
      return { ...state, chats: rest };
    }

    case "extraction/stored":
      return {
        ...invalidatePlan(state, action.tripId),
        extractions: {
          ...state.extractions,
          [action.tripId]: {
            tripId: action.tripId,
            createdAt: now,
            promptVersion: action.promptVersion,
            result: action.result,
            removed: [],
            lockedBy: [],
            ...(action.fromFallback ? { fromFallback: true } : {}),
          },
        },
      };

    case "extraction/itemRemoved": {
      const row = state.extractions[action.tripId];
      if (!row || row.removed.includes(action.key)) return state;
      return {
        ...invalidatePlan(state, action.tripId),
        extractions: {
          ...state.extractions,
          [action.tripId]: { ...row, removed: [...row.removed, action.key] },
        },
      };
    }

    case "extraction/itemAdded": {
      const row = state.extractions[action.tripId];
      if (!row) return state;
      const profiles = row.result.profiles.some((p) => p.participant === action.participant)
        ? row.result.profiles.map((p) =>
            p.participant === action.participant
              ? { ...p, items: [...p.items, action.item] }
              : p,
          )
        : [...row.result.profiles, { participant: action.participant, items: [action.item] }];

      return {
        ...invalidatePlan(state, action.tripId),
        extractions: {
          ...state.extractions,
          [action.tripId]: { ...row, result: { ...row.result, profiles } },
        },
      };
    }

    case "extraction/lockToggled": {
      const row = state.extractions[action.tripId];
      if (!row) return state;
      const locked = row.lockedBy.includes(action.participant)
        ? row.lockedBy.filter((p) => p !== action.participant)
        : [...row.lockedBy, action.participant];
      return {
        ...state,
        extractions: { ...state.extractions, [action.tripId]: { ...row, lockedBy: locked } },
      };
    }

    case "recommendations/stored":
      return {
        ...state,
        recommendations: { ...state.recommendations, [action.tripId]: cleanRecommendations(action.result, state.extractions[action.tripId]?.result.mentionedPlaces) },
      };

    case "vote/cast": {
      const key = `${action.tripId}|${action.placeId}|${action.person}`;
      // Casting the same vote again clears it, so a misclick is undoable.
      const next = state.votes[key] === action.vote ? undefined : action.vote;
      const votes = { ...state.votes };
      if (next === undefined) delete votes[key];
      else votes[key] = next;
      return { ...state, votes };
    }

    case "mustDo/toggled": {
      const key = `${action.tripId}|${action.placeId}|${action.person}`;
      return {
        ...state,
        mustDos: state.mustDos.includes(key)
          ? state.mustDos.filter((k) => k !== key)
          : [...state.mustDos, key],
      };
    }

    case "logistics/set":
      return {
        ...state,
        logistics: { ...state.logistics, [action.tripId]: action.logistics },
        bookings: { ...state.bookings, [action.tripId]: action.bookings },
      };

    case "itinerary/built":
      return {
        ...state,
        itineraries: { ...state.itineraries, [action.tripId]: action.itinerary },
      };

    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

/** The reducer React uses. Kept to two arguments so it matches useReducer. */
export function reducer(state: AppState, action: Action): AppState {
  return applyAction(state, action, Date.now());
}
