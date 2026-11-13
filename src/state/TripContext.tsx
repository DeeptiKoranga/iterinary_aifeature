import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import { reducer, initialState } from "./reducer";
import type { Action, AppState } from "./types";
import { tripRepo, type TripRepo } from "../data/repositories/tripRepo";
import type { PlanRow } from "../data/db";

interface TripContextValue {
  state: AppState;
  dispatch: (action: Action) => void;
}

const TripContext = createContext<TripContextValue | null>(null);

interface TripProviderProps {
  children: ReactNode;
  /** Injectable for tests. */
  repo?: TripRepo;
}

/** Collapses the plan-related slices into one row per trip for storage. */
function buildPlanRows(state: AppState): Record<string, PlanRow> {
  const ids = new Set([
    ...Object.keys(state.recommendations ?? {}),
    ...Object.keys(state.logistics ?? {}),
    ...Object.keys(state.itineraries ?? {}),
    ...Object.keys(state.bookings ?? {}),
  ]);

  const rows: Record<string, PlanRow> = {};
  for (const tripId of ids) {
    const prefix = `${tripId}|`;
    rows[tripId] = {
      tripId,
      updatedAt: Date.now(),
      ...(state.recommendations?.[tripId] ? { recommendations: state.recommendations[tripId] } : {}),
      votes: Object.fromEntries(
        Object.entries(state.votes ?? {}).filter(([k]) => k.startsWith(prefix)),
      ),
      mustDos: (state.mustDos ?? []).filter((k) => k.startsWith(prefix)),
      ...(state.logistics?.[tripId] ? { logistics: state.logistics[tripId] } : {}),
      bookings: state.bookings?.[tripId] ?? [],
      ...(state.itineraries?.[tripId] ? { itinerary: state.itineraries[tripId] } : {}),
    };
  }
  return rows;
}

export function TripProvider({ children, repo = tripRepo }: TripProviderProps) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const saving = useRef<Promise<void>>(Promise.resolve());

  // Hydrate once, before anything is allowed to persist.
  useEffect(() => {
    let cancelled = false;
    void repo.load().then((persisted) => {
      if (cancelled) return;
      dispatch({ type: "hydrated", ...persisted });
    });
    return () => {
      cancelled = true;
    };
  }, [repo]);

  // Persist after every change, but never before hydration — otherwise the
  // empty initial state would overwrite stored trips on a slow first read.
  useEffect(() => {
    if (!state.hydrated) return;
    saving.current = saving.current
      .then(() =>
        repo.save({
          trips: state.trips,
          tripOrder: state.tripOrder,
          identity: state.identity,
          chats: state.chats,
          extractions: state.extractions,
          plans: buildPlanRows(state),
        }),
      )
      .catch((err: unknown) => {
        console.error("Failed to persist trip state", err);
      });
  }, [state.hydrated, state.trips, state.tripOrder, state.identity, state.chats, state.extractions, state.recommendations, state.votes, state.mustDos, state.logistics, state.bookings, state.itineraries, repo]);

  return <TripContext.Provider value={{ state, dispatch }}>{children}</TripContext.Provider>;
}

export function useTrip(): TripContextValue {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error("useTrip must be used inside a TripProvider");
  return ctx;
}

/** Convenience for components that only dispatch. */
export function useTripDispatch(): (action: Action) => void {
  const { dispatch } = useTrip();
  return useCallback((action: Action) => dispatch(action), [dispatch]);
}
