"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Drawer from "@/components/ui/Drawer";
import { Chip, EditableChip } from "@/components/ui/Chip";
import {
  ActivityCardSkeleton,
  EmptyState,
  ErrorState,
  StageProgress,
  Toast,
} from "@/components/ui/States";
import DaySelector from "@/components/trip/DaySelector";
import TimelineView from "@/components/trip/Timeline";
import { ActivityDetailsDrawer, CostBreakdownDrawer } from "@/components/trip/Drawers";
import type { TripState, Validation, Place, Day, Stop } from "@/components/types";

const TripMap = dynamic(() => import("@/components/TripMap"), { ssr: false });

type Tab = "group" | "explore" | "plan";
const INR = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

const GENERATION_STAGES = [
  "Reading everyone's preferences",
  "Finding where the group disagrees",
  "Choosing activities for each day",
  "Checking the clock and the budget",
];

export default function Workspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [state, setState] = useState<TripState | null>(null);
  const [tab, setTab] = useState<Tab>("group");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "err" } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/trips/${id}`);
    if (!res.ok) return setError("This trip could not be loaded.");
    setState(await res.json());
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const call = useCallback(
    async (path: string, init: RequestInit, label: string) => {
      setBusy(label);
      setError(null);
      try {
        const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...init });
        const data = await res.json();
        if (!res.ok) {
          setError(data?.error?.message ?? "That did not work.");
          return null;
        }
        await load();
        return data;
      } catch {
        setError("The server could not be reached.");
        return null;
      } finally {
        setBusy(null);
      }
    },
    [load],
  );

  if (error && !state)
    return (
      <main className="mx-auto max-w-2xl p-6 sm:p-10">
        <ErrorState message={error} onRetry={load} />
      </main>
    );

  if (!state)
    return (
      <main className="mx-auto max-w-5xl px-4 py-10">
        <div className="h-8 w-52 motion-safe:animate-pulse rounded bg-[#eceeeb]" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <ActivityCardSkeleton />
          <ActivityCardSkeleton />
        </div>
      </main>
    );

  const { trip } = state;

  const patchTrip = async (field: string, raw: string) => {
    const value = raw === "" ? null : field === "travel_pace" ? raw : Number(raw);
    if (value !== null && field !== "travel_pace" && Number.isNaN(value)) {
      setToast({ msg: "That needs to be a number.", tone: "err" });
      return;
    }
    const ok = await call(
      `/api/trips/${id}`,
      { method: "PATCH", body: JSON.stringify({ [field]: value }) },
      "patch",
    );
    if (ok) setToast({ msg: "Updated.", tone: "ok" });
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-7 sm:pt-10">
      <header>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div>
            <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.02em] sm:text-[38px]">
              {trip.destination}
            </h1>
            <p className="mt-1.5 text-[14px] text-[var(--color-muted)]">
              Planned together by{" "}
              {state.members.length
                ? state.members.map((m) => m.name).join(", ")
                : "nobody yet"}
            </p>
          </div>

          <p className="meta pt-2 text-right tabular-nums">
            {state.usage.calls} model calls
            {state.version_count > 0 &&
              `, ${state.version_count} version${state.version_count === 1 ? "" : "s"}`}
          </p>
        </div>

        {/* Extracted fields are editable in place -- the model's reading is a
            proposal, and this is where you correct it. */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <EditableChip
            label="days"
            value={trip.duration_days}
            inputMode="numeric"
            disabled={!!busy}
            onCommit={(v) => patchTrip("duration_days", v)}
          />
          <EditableChip
            label="people"
            value={trip.group_size}
            inputMode="numeric"
            disabled={!!busy}
            onCommit={(v) => patchTrip("group_size", v)}
          />
          <EditableChip
            label="budget"
            value={trip.budget_total}
            inputMode="numeric"
            disabled={!!busy}
            onCommit={(v) => patchTrip("budget_total", v)}
          />
          <EditableChip
            label="pace"
            value={trip.travel_pace}
            disabled={!!busy}
            onCommit={(v) => patchTrip("travel_pace", v)}
          />
        </div>

        {trip.clarifications.length > 0 && (
          <div className="mt-4 rounded-[12px] bg-[var(--color-sand)] px-4 py-3.5">
            <p className="text-[13.5px] font-semibold">
              Roamly left these blank rather than guessing
            </p>
            <ul className="mt-1.5 space-y-1 text-[13.5px] leading-relaxed">
              {trip.clarifications.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        )}
      </header>

      <nav className="mt-7 flex gap-6 border-b border-[var(--color-line)]">
        {(["group", "explore", "plan"] as Tab[]).map((t) => {
          const count =
            t === "group" ? state.members.length : t === "explore" ? state.places.length : 0;
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`-mb-px border-b-2 pb-2.5 text-[14.5px] font-medium capitalize transition-colors ${
                tab === t
                  ? "border-[var(--color-teal)] text-[var(--color-teal)]"
                  : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              }`}
            >
              {t}
              {count > 0 && (
                <span className="ml-1.5 text-[12.5px] tabular-nums opacity-60">{count}</span>
              )}
            </button>
          );
        })}
      </nav>

      {error && (
        <div className="mt-5">
          <ErrorState message={error} />
        </div>
      )}

      <div className="mt-6">
        {tab === "group" && <GroupTab state={state} call={call} busy={busy} setToast={setToast} />}
        {tab === "explore" && <ExploreTab state={state} call={call} busy={busy} id={id} />}
        {tab === "plan" && (
          <PlanTab state={state} call={call} busy={busy} id={id} setToast={setToast} />
        )}
      </div>

      {toast && <Toast message={toast.msg} tone={toast.tone} onDone={() => setToast(null)} />}
    </main>
  );
}

/* ----------------------------------------------------------------- Group */

type CallFn = (p: string, i: RequestInit, l: string) => Promise<Record<string, unknown> | null>;

function GroupTab({
  state,
  call,
  busy,
  setToast,
}: {
  state: TripState;
  call: CallFn;
  busy: string | null;
  setToast: (t: { msg: string; tone: "ok" | "err" }) => void;
}) {
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const recon = state.itinerary?.reconciliation ?? null;
  const nameOf = (mid: string) => state.members.find((m) => m.id === mid)?.name ?? mid;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_330px]">
      <div className="space-y-5">
        {state.preferences.length === 0 && (
          <EmptyState
            title="Nobody has said what they want yet"
            body="Add each person and paste what they actually wrote. Roamly separates what someone genuinely cannot do from what they would merely prefer."
          />
        )}

        {state.preferences.map((p) => (
          <article key={p.member_id} className="card">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[16.5px] font-semibold">{p.member_name}</h3>
              {p.pref.travel_pace && <Chip>{p.pref.travel_pace} pace</Chip>}
            </div>

            <blockquote className="mt-2.5 border-l-2 border-[var(--color-line)] pl-3 text-[13.5px] italic leading-relaxed text-[var(--color-muted)]">
              {p.raw_text}
            </blockquote>

            <div className="mt-4 space-y-3 text-[13.5px]">
              {p.pref.hard_constraints.length > 0 && (
                <div className="rounded-[10px] bg-[#fdf1f1] px-3 py-2.5">
                  <p className="font-semibold text-[var(--color-err)]">
                    Will not: {p.pref.hard_constraints.join("; ")}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[var(--color-muted)]">
                    Treated as absolute. Never scheduled as a required stop.
                  </p>
                </div>
              )}
              {p.pref.interests.length > 0 && (
                <p>
                  <span className="text-[var(--color-muted)]">Wants </span>
                  {p.pref.interests.join(", ")}
                </p>
              )}
              {p.pref.dislikes.length > 0 && (
                <p>
                  <span className="text-[var(--color-muted)]">Would rather avoid </span>
                  {p.pref.dislikes.join(", ")}
                </p>
              )}
              {p.pref.budget_limit != null && (
                <p>
                  <span className="text-[var(--color-muted)]">Own limit </span>
                  {INR(p.pref.budget_limit)}
                </p>
              )}
            </div>
          </article>
        ))}

        {recon && recon.conflicts.length > 0 && (
          <section className="card">
            <h3 className="text-[16.5px] font-semibold">Where the group disagrees</h3>
            <div className="mt-4 space-y-5">
              {recon.conflicts.map((c, i) => (
                <div key={i}>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-[14.5px] font-semibold">{c.topic}</h4>
                    <Chip
                      tone={c.severity === "high" ? "err" : c.severity === "medium" ? "warn" : "neutral"}
                    >
                      {c.severity}
                    </Chip>
                  </div>
                  <p className="mt-1 text-[13px] text-[var(--color-muted)]">
                    {c.members_for.map(nameOf).join(", ") || "—"} against{" "}
                    {c.members_against.map(nameOf).join(", ") || "—"}
                  </p>
                  <p className="mt-2 text-[13.5px] leading-relaxed">{c.proposed_compromise}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <aside className="card h-fit lg:sticky lg:top-6">
        <h3 className="text-[15.5px] font-semibold">Add someone</h3>
        <label className="label mt-4" htmlFor="member-name">
          Their name
        </label>
        <input
          id="member-name"
          className="field"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Priya"
        />
        <label className="label mt-4" htmlFor="member-text">
          What did they say?
        </label>
        <textarea
          id="member-text"
          className="field min-h-[112px] resize-y"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="i want to do some trekking but nothing too hard, my knee is still recovering"
        />
        <p className="meta mt-2 leading-relaxed">
          Paste what they wrote. Messy is better than tidy here.
        </p>
        <button
          className="btn btn-primary mt-4 w-full"
          disabled={!!busy || !name.trim() || !text.trim()}
          onClick={async () => {
            const ok = await call(
              `/api/trips/${state.trip.id}/members`,
              { method: "POST", body: JSON.stringify({ name, text }) },
              "member",
            );
            if (ok) {
              setName("");
              setText("");
              setToast({ msg: `${name} added.`, tone: "ok" });
            }
          }}
        >
          {busy === "member" ? "Reading what they wrote…" : "Add to the group"}
        </button>
      </aside>
    </div>
  );
}

/* --------------------------------------------------------------- Explore */

const FILTERS = ["All", "Saved", "Adventure", "Nature", "Food", "Culture", "Relaxation"] as const;

function ExploreTab({
  state,
  call,
  busy,
  id,
}: {
  state: TripState;
  call: CallFn;
  busy: string | null;
  id: string;
}) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [detail, setDetail] = useState<Place | null>(null);
  const [shown, setShown] = useState(6);
  const nameOf = (mid: string) => state.members.find((m) => m.id === mid)?.name ?? "";

  const matches = (p: Place) => {
    if (filter === "All") return true;
    if (filter === "Saved") return Boolean(p.shortlisted);
    const hay = `${p.category ?? ""} ${p.name} ${p.description ?? ""}`.toLowerCase();
    if (filter === "Adventure") return /adventur|trek|ski|raft|paraglid|sport|hike/.test(hay);
    if (filter === "Nature") return /nature|valley|lake|waterfall|view|park|river|scenic/.test(hay);
    if (filter === "Food") return /food|cafe|café|restaurant|eat|market|cuisine/.test(hay);
    if (filter === "Culture") return /temple|monaster|museum|heritage|castle|gompa|cultur/.test(hay);
    return /relax|spa|spring|calm|leisure|chill/.test(hay);
  };

  const filtered = state.places.filter(matches);
  const visible = filtered.slice(0, shown);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[58ch]">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            Things to do in {state.trip.destination}
          </h2>
          <p className="meta mt-1 leading-relaxed">
            Roamly searches the web and records what each source actually said. Anything it could
            not confirm is shown as unknown rather than filled in.
          </p>
        </div>
        <button
          className="btn btn-primary"
          disabled={!!busy}
          onClick={() => call(`/api/trips/${id}/research`, { method: "POST" }, "research")}
        >
          {busy === "research"
            ? "Searching…"
            : state.places.length
              ? "Search again"
              : "Find activities"}
        </button>
      </div>

      {state.places.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => {
                setFilter(f);
                setShown(6);
              }}
              className={`min-h-[34px] rounded-full border px-3 text-[13px] transition-colors ${
                filter === f
                  ? "border-[var(--color-teal)] bg-[var(--color-teal)] text-white"
                  : "border-[var(--color-line)] text-[var(--color-muted)] hover:bg-white"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {busy === "research" && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <ActivityCardSkeleton />
          <ActivityCardSkeleton />
          <ActivityCardSkeleton />
          <ActivityCardSkeleton />
        </div>
      )}

      {!busy && state.places.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title="No activities yet"
            body="Add the group's preferences first, then search. Roamly uses what people said to decide what to look for."
          />
        </div>
      )}

      {!busy && filtered.length === 0 && state.places.length > 0 && (
        <div className="mt-6">
          <EmptyState
            title={`Nothing filed under ${filter.toLowerCase()}`}
            body="Try another filter, or search again to widen what Roamly looks for."
          />
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {visible.map((p) => (
          <ActivityCard
            key={p.id}
            place={p}
            id={id}
            call={call}
            busy={busy}
            nameOf={nameOf}
            onOpen={() => setDetail(p)}
          />
        ))}
      </div>

      {filtered.length > shown && (
        <button className="btn btn-quiet mt-5 w-full" onClick={() => setShown((n) => n + 6)}>
          Show more ({filtered.length - shown} left)
        </button>
      )}

      <ActivityDetailsDrawer
        place={detail}
        stop={null}
        nameOf={nameOf}
        onClose={() => setDetail(null)}
      />
    </div>
  );
}

function ActivityCard({
  place,
  id,
  call,
  busy,
  nameOf,
  onOpen,
}: {
  place: Place;
  id: string;
  call: CallFn;
  busy: string | null;
  nameOf: (m: string) => string;
  onOpen: () => void;
}) {
  const cost =
    place.cost_min == null && place.cost_max == null
      ? null
      : place.cost_min != null && place.cost_max != null && place.cost_min !== place.cost_max
        ? `${INR(place.cost_min)}–${INR(place.cost_max)}`
        : INR((place.cost_min ?? place.cost_max)!);
  const serves = place.matches_members.map(nameOf).filter(Boolean);
  const unverified = place.verification_status === "unverified";

  return (
    <article
      className={`card flex flex-col ${
        unverified ? "border-[var(--color-sand-edge)] bg-[var(--color-sand)]" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <button onClick={onOpen} className="text-left">
          <h3 className="text-[15.5px] font-semibold leading-snug hover:text-[var(--color-teal)]">
            {place.name}
          </h3>
        </button>
        <button
          className={`chip shrink-0 ${place.shortlisted ? "chip-ok" : ""}`}
          disabled={!!busy}
          onClick={() =>
            call(
              `/api/trips/${id}/activities`,
              {
                method: "POST",
                body: JSON.stringify({ place_id: place.id, shortlisted: !place.shortlisted }),
              },
              "shortlist",
            )
          }
        >
          {place.shortlisted ? "Saved" : "Save"}
        </button>
      </div>

      {place.description && (
        <p className="mt-2 line-clamp-3 text-[13.5px] leading-relaxed">{place.description}</p>
      )}

      <dl className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
        <div>
          <dt className="inline text-[var(--color-muted)]">Takes </dt>
          <dd className="inline font-medium">
            {place.estimated_duration_minutes
              ? `${Math.round((place.estimated_duration_minutes / 60) * 10) / 10}h`
              : "unknown"}
          </dd>
        </div>
        <div>
          <dt className="inline text-[var(--color-muted)]">Costs </dt>
          <dd className="inline font-medium">{cost ?? "unknown"}</dd>
        </div>
      </dl>

      {serves.length > 0 && (
        <p className="meta mt-2">Suits {serves.join(", ")}</p>
      )}

      <div className="mt-auto flex items-center justify-between gap-3 pt-3.5">
        <p className="text-[12.5px] text-[var(--color-muted)]">
          {place.verification_status === "verified"
            ? "Confirmed against sources"
            : place.verification_status === "partial"
              ? "Partly confirmed"
              : "Not confirmed"}
        </p>
        <button
          onClick={onOpen}
          className="text-[12.5px] text-[var(--color-teal)] underline underline-offset-2"
        >
          Details
        </button>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ Plan */

type Proposal = {
  change_request_id: string;
  understood_as: string;
  changes: { kind: string; description: string; day: number | null }[];
  cannot_satisfy: string[];
  validation: Validation;
};

function PlanTab({
  state,
  call,
  busy,
  id,
  setToast,
}: {
  state: TripState;
  call: CallFn;
  busy: string | null;
  id: string;
  setToast: (t: { msg: string; tone: "ok" | "err" }) => void;
}) {
  const [selectedDay, setSelectedDay] = useState(1);
  const [activeStop, setActiveStop] = useState<string | null>(null);
  const [detailStop, setDetailStop] = useState<Stop | null>(null);
  const [costOpen, setCostOpen] = useState(false);
  const [refineOpen, setRefineOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);

  const it = state.itinerary;
  const nameOf = (mid: string) => state.members.find((m) => m.id === mid)?.name ?? "";
  const placeById = useMemo(
    () => new Map(state.places.map((p) => [p.id, p])),
    [state.places],
  );

  const day: Day | undefined = it?.validated.days.find((d) => d.day === selectedDay);

  const mapStops = useMemo(() => {
    if (!day) return [];
    const out = [];
    let order = 0;
    for (const s of day.stops) {
      const p = placeById.get(s.place_id);
      order += 1;
      if (p?.latitude != null && p.longitude != null) {
        out.push({
          placeId: s.place_id,
          name: s.place_name,
          lat: p.latitude,
          lon: p.longitude,
          order,
          day: day.day,
        });
      }
    }
    return out;
  }, [day, placeById]);

  if (!it) {
    const shortlisted = state.places.filter((p) => p.shortlisted).length;
    const ready = state.preferences.length > 0 && state.places.length > 0;
    return (
      <div className="mx-auto max-w-[48ch]">
        {busy === "generate" ? (
          <div className="card">
            <h3 className="text-[16px] font-semibold">Building the plan</h3>
            <div className="mt-4">
              <StageProgress stages={GENERATION_STAGES} current={1} />
            </div>
          </div>
        ) : (
          <EmptyState
            title="No plan yet"
            body={
              state.preferences.length === 0
                ? "Add what each person wants first. Roamly plans around their constraints."
                : state.places.length === 0
                  ? "Find some activities first, over in Explore."
                  : shortlisted > 0
                    ? `Roamly will build the plan from your ${shortlisted} saved activities.`
                    : `Nothing is saved, so Roamly will plan from all ${state.places.length} activities it found.`
            }
            action={
              <button
                className="btn btn-primary"
                disabled={!!busy || !ready}
                onClick={() => call(`/api/trips/${id}/itinerary`, { method: "POST" }, "generate")}
              >
                Build the plan
              </button>
            }
          />
        )}
      </div>
    );
  }

  const openStop = (s: Stop) => {
    setDetailStop(s);
    setActiveStop(s.place_id);
  };

  const requestChange = async (text: string) => {
    const data = (await call(
      `/api/trips/${id}/revisions`,
      { method: "POST", body: JSON.stringify({ instruction: text }) },
      "revise",
    )) as Proposal | null;
    if (data) {
      setProposal(data);
      setRefineOpen(false);
    }
  };

  return (
    <div>
      <DaySelector days={it.validated.days} selected={selectedDay} onSelect={setSelectedDay} />

      <StatusLine v={it.validation} nameOf={nameOf} onOpenCost={() => setCostOpen(true)} />

      <div className="mt-6 grid gap-7 lg:grid-cols-[1fr_minmax(320px,38%)]">
        <section>
          {day && (
            <TimelineView
              day={day}
              nameOf={nameOf}
              activeStop={activeStop}
              onHoverStop={setActiveStop}
              onOpenStop={openStop}
              onReplace={(s) =>
                requestChange(`Replace ${s.place_name} on day ${day.day} with something else.`)
              }
              onRemove={(s) => requestChange(`Remove ${s.place_name} from day ${day.day}.`)}
              busy={!!busy}
            />
          )}

          {it.validated.tradeoffs.length > 0 && (
            <section className="mt-7 rounded-[12px] border border-[var(--color-line)] p-4">
              <h3 className="text-[14.5px] font-semibold">What the group gives up</h3>
              <ul className="mt-2 space-y-1.5 text-[13.5px] leading-relaxed">
                {it.validated.tradeoffs.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </section>
          )}
        </section>

        {/* Desktop: map beside the timeline. Mobile: a toggle, because the
            spec says the map must not permanently take half the screen. */}
        <aside className="hidden lg:block">
          <div className="sticky top-6">
            <div className="h-[380px] overflow-hidden rounded-[14px] border border-[var(--color-line)] bg-white p-2.5">
              <TripMap
                stops={mapStops}
                activeStop={activeStop}
                onSelectStop={setActiveStop}
              />
            </div>
            <p className="meta mt-2 leading-relaxed">
              {mapStops.length} of {day?.stops.length ?? 0} stops have confirmed coordinates. The
              dashed line joins them in order; it is not a road route.
            </p>
          </div>
        </aside>
      </div>

      {/* Mobile actions */}
      <div className="mt-7 flex gap-2 lg:hidden">
        <button className="btn btn-quiet flex-1" onClick={() => setMapOpen(true)}>
          Map
        </button>
        <button className="btn btn-quiet flex-1" onClick={() => setCostOpen(true)}>
          Costs
        </button>
      </div>

      <button
        className="btn btn-primary mt-4 w-full lg:mt-7 lg:w-auto"
        disabled={!!busy}
        onClick={() => setRefineOpen(true)}
      >
        Change something
      </button>

      {/* --- drawers --- */}
      <Drawer open={mapOpen} onClose={() => setMapOpen(false)} title={`Day ${selectedDay} on the map`}>
        <div className="h-[60vh] overflow-hidden rounded-[12px]">
          <TripMap stops={mapStops} activeStop={activeStop} onSelectStop={setActiveStop} />
        </div>
        <p className="meta mt-3 leading-relaxed">
          The dashed line joins stops in order. It is not a road route, and the travel times are
          straight-line estimates.
        </p>
      </Drawer>

      <CostBreakdownDrawer
        open={costOpen}
        onClose={() => setCostOpen(false)}
        validation={it.validation}
        days={it.validated.days}
        groupSize={state.trip.group_size}
      />

      <ActivityDetailsDrawer
        place={detailStop ? (placeById.get(detailStop.place_id) ?? null) : null}
        stop={detailStop}
        nameOf={nameOf}
        onClose={() => setDetailStop(null)}
      />

      <Drawer
        open={refineOpen}
        onClose={() => setRefineOpen(false)}
        title="Change the plan"
        subtitle="Nothing changes until you approve it"
      >
        <textarea
          className="field min-h-[92px] resize-y"
          placeholder="day 2 is too packed, drop something"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
        />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[
            `Make day ${selectedDay} less tiring`,
            "Find a cheaper alternative",
            "Keep an evening free",
          ].map((q) => (
            <button
              key={q}
              onClick={() => setInstruction(q)}
              className="chip hover:border-[var(--color-teal)]"
            >
              {q}
            </button>
          ))}
        </div>
        <button
          className="btn btn-primary mt-4 w-full"
          disabled={!!busy || !instruction.trim()}
          onClick={() => requestChange(instruction)}
        >
          {busy === "revise" ? "Working it out…" : "See what would change"}
        </button>
      </Drawer>

      <Drawer
        open={Boolean(proposal)}
        onClose={() => setProposal(null)}
        title="Proposed change"
        subtitle={proposal ? `From version ${it.version}` : undefined}
        footer={
          proposal && (
            <div className="flex gap-2">
              <button
                className="btn btn-primary flex-1"
                disabled={!!busy}
                onClick={async () => {
                  const ok = await call(
                    `/api/trips/${id}/revisions/${proposal.change_request_id}`,
                    { method: "PATCH", body: JSON.stringify({ action: "apply" }) },
                    "apply",
                  );
                  setProposal(null);
                  setInstruction("");
                  if (ok) setToast({ msg: "Applied. Previous version kept.", tone: "ok" });
                }}
              >
                Apply it
              </button>
              <button
                className="btn btn-quiet"
                disabled={!!busy}
                onClick={async () => {
                  await call(
                    `/api/trips/${id}/revisions/${proposal.change_request_id}`,
                    { method: "PATCH", body: JSON.stringify({ action: "reject" }) },
                    "reject",
                  );
                  setProposal(null);
                }}
              >
                Discard
              </button>
            </div>
          )
        }
      >
        {proposal && (
          <>
            <p className="meta">Roamly understood this as</p>
            <p className="mt-1 text-[14px] italic leading-relaxed">{proposal.understood_as}</p>

            <ul className="mt-5 space-y-2.5">
              {proposal.changes.map((c, i) => (
                <li key={i} className="flex gap-2.5 text-[13.5px]">
                  <Chip
                    tone={c.kind === "removed" ? "err" : c.kind === "added" ? "ok" : "neutral"}
                  >
                    {c.kind}
                  </Chip>
                  <span className="leading-relaxed">{c.description}</span>
                </li>
              ))}
            </ul>

            {proposal.cannot_satisfy.length > 0 && (
              <div className="mt-5 rounded-[10px] bg-[#fdf1f1] px-4 py-3">
                <p className="text-[13px] font-semibold text-[var(--color-err)]">
                  Could not do
                </p>
                <ul className="mt-1 space-y-1 text-[13px]">
                  {proposal.cannot_satisfy.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

            {proposal.validation.validation_status === "infeasible" && (
              <p className="mt-4 text-[13.5px] text-[var(--color-err)]">
                Careful: the changed plan fails the schedule check.
              </p>
            )}
          </>
        )}
      </Drawer>
    </div>
  );
}

function StatusLine({
  v,
  nameOf,
  onOpenCost,
}: {
  v: Validation;
  nameOf: (m: string) => string;
  onOpenCost: () => void;
}) {
  const blocking = v.issues.filter((i) => i.severity === "blocking");

  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-y border-[var(--color-line)] py-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13.5px]">
        <span className={blocking.length ? "text-[var(--color-err)]" : ""}>
          {blocking.length
            ? `${blocking.length} problem${blocking.length === 1 ? "" : "s"} with this plan`
            : v.validation_status === "ok"
              ? "Times and costs check out"
              : "Times add up, some facts unconfirmed"}
        </span>
        {v.least_served_member && (
          <span className="text-[var(--color-muted)]">
            Least served: {nameOf(v.least_served_member)}
          </span>
        )}
      </div>

      <button onClick={onOpenCost} className="text-[13.5px] tabular-nums underline underline-offset-2">
        {INR(v.known_cost_max)} each so far
        {v.has_unpriced_items && (
          <span className="ml-1 font-normal text-[var(--color-muted)]">(partial)</span>
        )}
      </button>

      {blocking.length > 0 && (
        <ul className="w-full space-y-1 text-[13px] text-[var(--color-err)]">
          {blocking.map((i, n) => (
            <li key={n}>{i.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
