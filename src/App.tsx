import { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader } from "./components/layout";
import { TelemetryPanel } from "./components/domain/TelemetryPanel";
import { Dashboard } from "./screens/Dashboard";
import { CreateTrip } from "./screens/CreateTrip";
import { DeleteTripDialog } from "./screens/Dashboard/DeleteTripDialog";
import { Invite, tripIdFromHash } from "./screens/Invite";
import { Join } from "./screens/Join";
import { Brainstorm } from "./screens/Brainstorm";
import { Import } from "./screens/Import";
import { Preferences } from "./screens/Preferences";
import { Recommendations } from "./screens/Recommendations";
import { Logistics } from "./screens/Logistics";
import { Itinerary } from "./screens/Itinerary";
import { TripShell } from "./screens/TripShell";
import { Working } from "./screens/Working";
import { useTrip, currentTrips, activeTrip, currentUserName, isHost } from "./state";
import { compactProfile, withoutRemovedItems } from "./state/groupProfile";
import { extractPreferences } from "./ai/extraction";
import { EXTRACTION_PROMPT_VERSION } from "./ai/prompts/extraction.v1";
import { recommendPlaces } from "./ai/recommendation";
import { discoverPlaces } from "./places/discover";
import { buildPlan } from "./optimizer/build";
import { diffPlans, type PlanDiff } from "./optimizer/costs";
import { hasCoordinates, nextPhase, previousPhase, PHASE_LABELS } from "./types/domain";
import type { FixedBooking, Logistics as LogisticsData } from "./types/logistics";
import type { Itinerary as ItineraryType } from "./types/itinerary";
import type { Vote } from "./state/types";

/** A sensible default trip date while real dates are not collected earlier. */
function todayPlus(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export default function App() {
  const { state, dispatch } = useTrip();
  const latestState = useRef(state);
  latestState.current = state;
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState<string[]>([]);
  const [reoptimising, setReoptimising] = useState(false);
  const [proposal, setProposal] = useState<{ itinerary: ItineraryType; diff: PlanDiff } | null>(null);
  /** Set when the page was opened with an invite link. */
  const [joiningTripId, setJoiningTripId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : tripIdFromHash(window.location.hash),
  );
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef<string | null>(null);

  const trip = activeTrip(state);
  const userName = currentUserName(state, trip);
  const tripId = trip?.id ?? null;

  const runExtraction = useCallback(async () => {
    if (!trip) return;
    const chat = state.chats[trip.id];
    if (!chat) return;

    setBusy(true);
    setError(null);
    const outcome = await extractPreferences({
      destination: trip.destination.name,
      chat: chat.chat,
    });
    inFlight.current = null;
    setBusy(false);
    if (latestState.current.chats[trip.id] !== chat) return;

    if (!outcome.ok) {
      setError(outcome.reason);
      return;
    }
    dispatch({
      type: "extraction/stored",
      tripId: trip.id,
      promptVersion: EXTRACTION_PROMPT_VERSION,
      result: outcome.result,
      ...(outcome.fromFallback ? { fromFallback: true } : {}),
    });
  }, [trip, state.chats, dispatch]);

  const runRecommendations = useCallback(async () => {
    if (!trip) return;
    const extraction = state.extractions[trip.id];
    const dest = trip.destination;
    if (!extraction || !hasCoordinates(dest)) return;

    setBusy(true);
    setError(null);

    try {
      const centre = { lat: dest.lat, lon: dest.lon };
      const discovered = await discoverPlaces(
        centre,
        [{ names: extraction.result.mentionedPlaces, source: "chat" }],
        dest.name,
      );
      if (latestState.current.extractions[trip.id] !== extraction) return;

      const outcome = await recommendPlaces({
        destination: dest.name,
        centre,
        candidates: discovered.places,
        unresolvedPlaces: discovered.rejected,
        groupProfile: compactProfile(extraction.result, extraction.removed),
        participants: trip.participants.map((p) => p.name),
      });
      if (latestState.current.extractions[trip.id] !== extraction) return;
      if (!outcome.ok) {
        setError(outcome.reason);
        return;
      }
      dispatch({ type: "recommendations/stored", tripId: trip.id, result: outcome.result });
    } catch (err) {
      if (latestState.current.extractions[trip.id] === extraction) {
        setError(err instanceof Error ? err.message : "Places could not be loaded. Try again.");
      }
    } finally {
      inFlight.current = null;
      setBusy(false);
    }
  }, [trip, state.extractions, dispatch]);

  /** Kick off the call for the current phase once, when its data is missing. */
  useEffect(() => {
    if (!trip || busy || error) return;
    const marker = `${trip.id}|${trip.phase}`;
    if (inFlight.current === marker) return;

    if (trip.phase === "preferences" && !state.extractions[trip.id]) {
      inFlight.current = marker;
      void runExtraction();
    } else if (trip.phase === "recommendations" && !state.recommendations[trip.id]) {
      inFlight.current = marker;
      void runRecommendations();
    }
  }, [trip, busy, error, state.extractions, state.recommendations, runExtraction, runRecommendations]);

  useEffect(() => {
    setError(null);
    inFlight.current = null;
  }, [tripId]);

  /** Follow an invite link if one is opened while the app is already running. */
  useEffect(() => {
    const onHash = () => setJoiningTripId(tripIdFromHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const clearJoin = useCallback(() => {
    setJoiningTripId(null);
    if (typeof window !== "undefined" && window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const generate = useCallback(
    async (logistics: LogisticsData, bookings: FixedBooking[]) => {
      if (!trip) return;
      const extraction = state.extractions[trip.id];
      const recs = state.recommendations[trip.id];
      if (!extraction || !recs) return;

      dispatch({ type: "logistics/set", tripId: trip.id, logistics, bookings });
      setBusy(true);
      setError(null);

      try {
        const itinerary = await buildPlan({
          tripId: trip.id,
          participants: trip.participants.map((p) => p.name),
          extraction: withoutRemovedItems(extraction.result, extraction.removed),
          recommendations: recs,
          logistics,
          bookings,
          votes: state.votes,
          mustDoKeys: state.mustDos,
        });
        dispatch({ type: "itinerary/built", tripId: trip.id, itinerary });
        dispatch({ type: "trip/phaseSet", tripId: trip.id, phase: "itinerary" });
      } catch (err) {
        setError(err instanceof Error ? err.message : "The plan could not be built");
      } finally {
        setBusy(false);
      }
    },
    [trip, state.extractions, state.recommendations, state.votes, state.mustDos, dispatch],
  );

  /** Builds an alternative with a different seed, so the local search explores
   *  a different order. Costs nothing: the optimizer is deterministic and
   *  offline, so the preview is exactly what applying it would give. */
  const reoptimise = useCallback(async () => {
    if (!trip) return;
    const current = state.itineraries[trip.id];
    const extraction = state.extractions[trip.id];
    const recs = state.recommendations[trip.id];
    const logistics = state.logistics[trip.id];
    if (!current || !extraction || !recs || !logistics) return;

    setReoptimising(true);
    try {
      const candidate = await buildPlan({
        tripId: trip.id,
        participants: trip.participants.map((p) => p.name),
        extraction: withoutRemovedItems(extraction.result, extraction.removed),
        recommendations: recs,
        logistics,
        bookings: state.bookings[trip.id] ?? [],
        votes: state.votes,
        mustDoKeys: state.mustDos,
        locked,
        seed: current.seed + 1,
      });
      setProposal({ itinerary: candidate, diff: diffPlans(current, candidate) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not work out an alternative");
    } finally {
      setReoptimising(false);
    }
  }, [trip, state, locked]);

  const goBack = useCallback(() => {
    if (!trip) return;
    const prev = previousPhase(trip.phase);
    if (prev) dispatch({ type: "trip/phaseSet", tripId: trip.id, phase: prev });
  }, [trip, dispatch]);

  const advance = useCallback(
    (from: Parameters<typeof nextPhase>[0]) => {
      if (!trip) return;
      const next = nextPhase(from);
      if (next) dispatch({ type: "trip/phaseSet", tripId: trip.id, phase: next });
    },
    [trip, dispatch],
  );

  function renderTrip() {
    if (!trip) return null;

    if (trip.phase === "invite") {
      return (
        <Invite
          trip={trip}
          onAddMember={(name) =>
            dispatch({ type: "trip/participantAdded", tripId: trip.id, name })
          }
          onSetWhatsapp={(link) =>
            dispatch({ type: "trip/whatsappLinkSet", tripId: trip.id, link })
          }
          onContinue={() => advance("invite")}
        />
      );
    }

    if (trip.phase === "brainstorm") {
      return (
        <Brainstorm
          trip={trip}
          isHost={isHost(state, trip)}
          hostName={trip.participants.find((p) => p.role === "host")?.name ?? "the host"}
          onFinish={() => advance("brainstorm")}
        />
      );
    }

    if (trip.phase === "import") {
      const row = state.chats[trip.id];
      return (
        <Import
          trip={trip}
          existing={row ? { fileName: row.fileName, chat: row.chat } : undefined}
          onImported={(fileName, chat, hostAs) =>
            dispatch({
              type: "chat/imported",
              tripId: trip.id,
              row: { tripId: trip.id, fileName, importedAt: Date.now(), chat },
              ...(hostAs ? { hostAs } : {}),
            })
          }
          onContinue={() => advance("import")}
        />
      );
    }

    if (trip.phase === "preferences") {
      const row = state.extractions[trip.id];
      if (!row) {
        return (
          <Working
            trip={trip}
            stage="understand"
            title="Reading your chat"
            detail="Working out what everyone wants and what can't be moved."
            error={error ?? undefined}
            onRetry={() => {
              setError(null);
              inFlight.current = null;
            }}
          />
        );
      }
      return (
        <Preferences
          trip={trip}
          row={row}
          currentUser={userName}
          onRemove={(key) => dispatch({ type: "extraction/itemRemoved", tripId: trip.id, key })}
          onAdd={(participant, item) =>
            dispatch({ type: "extraction/itemAdded", tripId: trip.id, participant, item })
          }
          onToggleLock={(participant) =>
            dispatch({ type: "extraction/lockToggled", tripId: trip.id, participant })
          }
          onContinue={() => advance("preferences")}
        />
      );
    }

    if (trip.phase === "logistics") {
      const existing = state.logistics[trip.id];
      const dest = trip.destination;
      const accommodation =
        existing?.accommodation ??
        (hasCoordinates(dest)
          ? { name: `Staying in ${dest.name}`, lat: dest.lat, lon: dest.lon }
          : null);

      return (
        <Logistics
          trip={trip}
          isHost={isHost(state, trip)}
          hostName={trip.participants.find((p) => p.role === "host")?.name ?? "the host"}
          bookings={state.bookings[trip.id] ?? []}
          initial={
            existing ?? {
              arrivalDate: todayPlus(14),
              arrivalTime: "09:00",
              departureDate: todayPlus(16),
              departureTime: "19:00",
              accommodation,
              transport: "cab",
              budgetPerPersonInr: 4000,
            }
          }
          onGenerate={(logistics, bookings) => void generate(logistics, bookings)}
        />
      );
    }

    if (trip.phase === "itinerary" || trip.phase === "complete") {
      const built = state.itineraries[trip.id];
      if (!built) {
        return (
          <Working
            trip={trip}
            stage="plan"
            title="Working out the plan"
            detail="Protecting what can't move, then fitting everything else around it."
            error={error ?? undefined}
            onRetry={() => {
              setError(null);
              inFlight.current = null;
            }}
          />
        );
      }
      return (
        <Itinerary
          trip={trip}
          itinerary={built}
          currentUser={userName}
          isHost={isHost(state, trip)}
          hostName={trip.participants.find((p) => p.role === "host")?.name ?? "The host"}
          budgetPerPersonInr={state.logistics[trip.id]?.budgetPerPersonInr ?? null}
          home={
            state.logistics[trip.id]?.accommodation
              ? {
                  lat: state.logistics[trip.id]!.accommodation!.lat,
                  lon: state.logistics[trip.id]!.accommodation!.lon,
                }
              : null
          }
          reoptimising={reoptimising}
          diff={proposal?.diff ?? null}
          onReoptimise={() => void reoptimise()}
          onKeepPlan={() => setProposal(null)}
          onApplyPlan={() => {
            if (proposal) {
              dispatch({ type: "itinerary/built", tripId: trip.id, itinerary: proposal.itinerary });
            }
            setProposal(null);
          }}
          onToggleLock={(placeId) =>
            setLocked((l) => (l.includes(placeId) ? l.filter((x) => x !== placeId) : [...l, placeId]))
          }
          onApprove={() => advance("itinerary")}
        />
      );
    }

    if (trip.phase === "recommendations") {
      const result = state.recommendations[trip.id];
      if (!result && error) {
        return (
          <Working
            trip={trip}
            stage="choose"
            title="Finding things to do"
            detail="Looking up real places around your destination and matching them to the group."
            error={error ?? undefined}
            onRetry={() => {
              setError(null);
              inFlight.current = null;
            }}
          />
        );
      }
      return (
        <Recommendations
          trip={trip}
          currentUser={userName}
          loading={!result}
          result={result ?? { recommendations: [], unknownIds: [], rejectedSuggestions: [] }}
          votes={state.votes}
          mustDos={state.mustDos}
          onVote={(placeId, vote: Vote) =>
            dispatch({ type: "vote/cast", tripId: trip.id, placeId, person: userName, vote })
          }
          onToggleMustDo={(placeId) =>
            dispatch({ type: "mustDo/toggled", tripId: trip.id, placeId, person: userName })
          }
          onContinue={() => advance("recommendations")}
        />
      );
    }

    return (
      <TripShell
        trip={trip}
        onAdvance={(phase) => dispatch({ type: "trip/phaseSet", tripId: trip.id, phase })}
      />
    );
  }

  return (
    <>
      <AppHeader
        identity={userName}
        people={trip?.participants ?? []}
        onChangeIdentity={(name) => dispatch({ type: "identity/set", name })}
        onHome={() => dispatch({ type: "view/dashboard" })}
        {...(trip && previousPhase(trip.phase)
          ? { onBack: goBack, backLabel: PHASE_LABELS[previousPhase(trip.phase)!] }
          : {})}
      />

      {!state.hydrated ? (
        <div className="mx-auto max-w-6xl px-[var(--spacing-gutter)] pt-16 sm:px-6">
          <p className="text-small text-muted-strong">Loading your trips…</p>
        </div>
      ) : joiningTripId !== null ? (
        <Join
          trip={state.trips[joiningTripId] ?? null}
          onJoin={(name) => {
            // Following an invite link is how you say who you are on this
            // device — the nearest thing to signing in, without a password.
            dispatch({ type: "identity/set", name });
            dispatch({ type: "trip/participantAdded", tripId: joiningTripId, name });
            dispatch({ type: "view/trip", tripId: joiningTripId });
            clearJoin();
          }}
          onDismiss={clearJoin}
        />
      ) : trip ? (
        renderTrip()
      ) : (
        <Dashboard
          greetingName={userName}
          trips={currentTrips(state)}
          pastTrips={state.pastTrips}
          onOpenTrip={(id) => dispatch({ type: "view/trip", tripId: id })}
          onCreateTrip={() => setCreating(true)}
          onDeleteTrip={(id) => setDeleting(id)}
        />
      )}

      <DeleteTripDialog
        trip={deleting ? (state.trips[deleting] ?? null) : null}
        carries={{
          chat: Boolean(deleting && state.chats[deleting]),
          preferences: Boolean(deleting && state.extractions[deleting]),
          itinerary: Boolean(deleting && state.itineraries[deleting]),
        }}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) dispatch({ type: "trip/deleted", tripId: deleting });
          setDeleting(null);
        }}
      />

      <TelemetryPanel />

      <CreateTrip
        open={creating}
        hostName={userName}
        onClose={() => setCreating(false)}
        onCreate={(t) => {
          const host = t.participants.find((p) => p.role === "host");
          if (host) dispatch({ type: "identity/set", name: host.name });
          dispatch({ type: "trip/created", trip: t });
          setCreating(false);
        }}
      />
    </>
  );
}
