"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { TripState, Validation, Place, Day } from "@/components/types";

const TripMap = dynamic(() => import("@/components/TripMap"), { ssr: false });

type Tab = "group" | "explore" | "plan";

const INR = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export default function Workspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [state, setState] = useState<TripState | null>(null);
  const [tab, setTab] = useState<Tab>("group");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/trips/${id}`);
    if (!res.ok) {
      setError("Could not load this trip.");
      return;
    }
    setState(await res.json());
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function call(path: string, init: RequestInit, label: string) {
    setBusy(label);
    setError(null);
    try {
      const res = await fetch(path, {
        headers: { "Content-Type": "application/json" },
        ...init,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Something went wrong.");
        return null;
      }
      await load();
      return data;
    } catch {
      setError("Could not reach the server.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  if (error && !state) {
    return <main className="mx-auto max-w-2xl p-10"><div className="card">{error}</div></main>;
  }
  if (!state) {
    return <main className="mx-auto max-w-2xl p-10"><p className="meta">Loading…</p></main>;
  }

  const { trip } = state;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--color-teal)]">
            Roamly
          </p>
          <h1 className="mt-1 text-[28px] font-bold leading-tight">{trip.destination}</h1>
          <p className="meta mt-1">
            {trip.duration_days ? `${trip.duration_days} days` : "duration not stated"} ·{" "}
            {trip.group_size ? `${trip.group_size} people` : "group size not stated"} ·{" "}
            {trip.budget_total ? `${INR(trip.budget_total)} total` : "no budget stated"}
          </p>
        </div>
        <div className="text-right">
          <p className="meta">
            {state.usage.calls} model calls · ${state.usage.estimated_cost_usd.toFixed(3)}
          </p>
          {state.version_count > 0 && (
            <p className="meta">
              {state.version_count} itinerary version{state.version_count === 1 ? "" : "s"}
            </p>
          )}
        </div>
      </header>

      {trip.clarifications.length > 0 && (
        <div className="mt-5 rounded-[12px] border border-[#ecd9bb] bg-[#fdf7ee] px-4 py-3">
          <p className="text-[13px] font-semibold text-[var(--color-warn)]">
            Roamly could not work these out from your description
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[13.5px] text-[var(--color-ink)]">
            {trip.clarifications.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
          <p className="meta mt-2">It left them blank rather than guessing.</p>
        </div>
      )}

      <nav className="mt-7 flex gap-1 border-b border-[var(--color-line)]">
        {(["group", "explore", "plan"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-[14px] font-medium capitalize ${
              tab === t
                ? "border-[var(--color-teal)] text-[var(--color-teal)]"
                : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]"
            }`}
          >
            {t}
            {t === "group" && state.members.length > 0 && ` (${state.members.length})`}
            {t === "explore" && state.places.length > 0 && ` (${state.places.length})`}
          </button>
        ))}
      </nav>

      {error && (
        <div className="mt-5 rounded-[10px] border border-[#edcfcf] bg-[#fdf1f1] px-4 py-3 text-[14px] text-[var(--color-err)]">
          {error}
        </div>
      )}

      <div className="mt-6">
        {tab === "group" && <GroupTab state={state} call={call} busy={busy} />}
        {tab === "explore" && <ExploreTab state={state} call={call} busy={busy} id={id} />}
        {tab === "plan" && <PlanTab state={state} call={call} busy={busy} id={id} />}
      </div>
    </main>
  );
}

/* ---------------------------------------------------------------- Group */

function GroupTab({
  state, call, busy,
}: {
  state: TripState;
  call: (p: string, i: RequestInit, l: string) => Promise<unknown>;
  busy: string | null;
}) {
  const [name, setName] = useState("");
  const [text, setText] = useState("");

  const recon = state.itinerary?.reconciliation ?? null;
  const nameOf = (mid: string) =>
    state.members.find((m) => m.id === mid)?.name ?? mid;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        {state.preferences.length === 0 && (
          <div className="card">
            <p className="text-[15px] font-semibold">Nobody has added what they want yet.</p>
            <p className="meta mt-1">
              Add each person and what they said, in their own words. Roamly separates what
              someone genuinely cannot do from what they would merely prefer.
            </p>
          </div>
        )}

        {state.preferences.map((p) => (
          <div key={p.member_id} className="card">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[16px] font-semibold">{p.member_name}</h3>
              {p.pref.travel_pace && <span className="chip">{p.pref.travel_pace} pace</span>}
            </div>
            <p className="meta mt-2 italic">“{p.raw_text}”</p>

            <div className="mt-4 space-y-2.5 text-[13.5px]">
              {p.pref.hard_constraints.length > 0 && (
                <div>
                  <span className="font-semibold text-[var(--color-err)]">Will not: </span>
                  {p.pref.hard_constraints.join(", ")}
                  <p className="meta mt-0.5">
                    Treated as absolute — never scheduled as a required stop.
                  </p>
                </div>
              )}
              {p.pref.interests.length > 0 && (
                <div>
                  <span className="font-semibold">Wants: </span>
                  {p.pref.interests.join(", ")}
                </div>
              )}
              {p.pref.dislikes.length > 0 && (
                <div>
                  <span className="font-semibold">Would rather avoid: </span>
                  {p.pref.dislikes.join(", ")}
                </div>
              )}
              {p.pref.budget_limit != null && (
                <div><span className="font-semibold">Own limit: </span>{INR(p.pref.budget_limit)}</div>
              )}
            </div>

            {p.pref.clarification_required && p.pref.clarification_questions.length > 0 && (
              <div className="mt-3 rounded-[8px] bg-[#fdf7ee] px-3 py-2">
                <p className="text-[12.5px] font-semibold text-[var(--color-warn)]">Unclear:</p>
                <ul className="list-disc pl-4 text-[13px]">
                  {p.pref.clarification_questions.map((q, i) => <li key={i}>{q}</li>)}
                </ul>
              </div>
            )}
          </div>
        ))}

        {recon && recon.conflicts.length > 0 && (
          <div className="card">
            <h3 className="text-[16px] font-semibold">Where the group disagrees</h3>
            <div className="mt-3 space-y-4">
              {recon.conflicts.map((c, i) => (
                <div key={i} className="border-l-2 border-[var(--color-line)] pl-3">
                  <div className="flex items-center gap-2">
                    <p className="text-[14px] font-semibold">{c.topic}</p>
                    <span className={`chip ${c.severity === "high" ? "chip-err" : c.severity === "medium" ? "chip-warn" : ""}`}>
                      {c.severity}
                    </span>
                  </div>
                  <p className="meta mt-1">
                    {c.members_for.map(nameOf).join(", ") || "—"} vs{" "}
                    {c.members_against.map(nameOf).join(", ") || "—"}
                  </p>
                  <p className="mt-1.5 text-[13.5px]"><strong>Compromise:</strong> {c.proposed_compromise}</p>
                  <p className="meta mt-1">{c.rationale}</p>
                </div>
              ))}
            </div>
            {recon.unmet_hard_constraints.length > 0 && (
              <div className="mt-4 rounded-[8px] border border-[#edcfcf] bg-[#fdf1f1] px-3 py-2">
                <p className="text-[13px] font-semibold text-[var(--color-err)]">
                  Could not be honoured
                </p>
                <ul className="list-disc pl-4 text-[13px]">
                  {recon.unmet_hard_constraints.map((u, i) => <li key={i}>{u}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      <aside className="card h-fit lg:sticky lg:top-6">
        <h3 className="text-[15px] font-semibold">Add someone</h3>
        <label className="label mt-4">Name</label>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya" />
        <label className="label mt-4">What did they say?</label>
        <textarea
          className="field min-h-[110px] resize-y"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="i want to do some trekking but nothing too hard, my knee is still recovering. also love local food"
        />
        <p className="meta mt-2">Paste what they actually wrote. Messy text is the point.</p>
        <button
          className="btn btn-primary mt-4 w-full"
          disabled={!!busy || !name.trim() || !text.trim()}
          onClick={async () => {
            const ok = await call(
              `/api/trips/${state.trip.id}/members`,
              { method: "POST", body: JSON.stringify({ name, text }) },
              "member",
            );
            if (ok) { setName(""); setText(""); }
          }}
        >
          {busy === "member" ? "Reading…" : "Add to group"}
        </button>
      </aside>
    </div>
  );
}

/* -------------------------------------------------------------- Explore */

function ExploreTab({
  state, call, busy, id,
}: {
  state: TripState;
  call: (p: string, i: RequestInit, l: string) => Promise<unknown>;
  busy: string | null;
  id: string;
}) {
  const nameOf = (mid: string) => state.members.find((m) => m.id === mid)?.name ?? null;

  return (
    <div>
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-[15px] font-semibold">
            Researched activities in {state.trip.destination}
          </h3>
          <p className="meta mt-1">
            Roamly searches the web and records what each source actually said. Anything it
            could not confirm is shown as unknown, not filled in.
          </p>
        </div>
        <button
          className="btn btn-primary"
          disabled={!!busy}
          onClick={() => call(`/api/trips/${id}/research`, { method: "POST" }, "research")}
        >
          {busy === "research"
            ? "Searching the web…"
            : state.places.length
              ? "Research again"
              : "Research activities"}
        </button>
      </div>

      {busy === "research" && (
        <p className="meta mt-4">
          This runs real web searches and usually takes 30–90 seconds.
        </p>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {state.places.map((p) => (
          <ActivityCard key={p.id} place={p} id={id} call={call} busy={busy} nameOf={nameOf} />
        ))}
      </div>
    </div>
  );
}

function ActivityCard({
  place, id, call, busy, nameOf,
}: {
  place: Place;
  id: string;
  call: (p: string, i: RequestInit, l: string) => Promise<unknown>;
  busy: string | null;
  nameOf: (m: string) => string | null;
}) {
  const [open, setOpen] = useState(false);
  const cost =
    place.cost_min == null && place.cost_max == null
      ? null
      : place.cost_min != null && place.cost_max != null && place.cost_min !== place.cost_max
        ? `${INR(place.cost_min)}–${INR(place.cost_max)}`
        : INR((place.cost_min ?? place.cost_max)!);

  const serves = place.matches_members.map(nameOf).filter(Boolean) as string[];

  return (
    <div className="card">
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-[15.5px] font-semibold leading-snug">{place.name}</h4>
        <button
          className={`chip shrink-0 ${place.shortlisted ? "chip-ok" : ""}`}
          disabled={!!busy}
          onClick={() =>
            call(
              `/api/trips/${id}/activities`,
              { method: "POST", body: JSON.stringify({ place_id: place.id, shortlisted: !place.shortlisted }) },
              "shortlist",
            )
          }
        >
          {place.shortlisted ? "✓ shortlisted" : "+ shortlist"}
        </button>
      </div>

      {place.description && (
        <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--color-ink)]">
          {place.description}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {place.category && <span className="chip">{place.category}</span>}
        <span className="chip">
          {place.estimated_duration_minutes
            ? `${Math.round(place.estimated_duration_minutes / 60 * 10) / 10} h`
            : "duration unknown"}
        </span>
        <span className="chip">{cost ?? "price unknown"}</span>
        <span
          className={`chip ${
            place.verification_status === "verified"
              ? "chip-ok"
              : place.verification_status === "unverified"
                ? "chip-err"
                : "chip-warn"
          }`}
        >
          {place.verification_status}
        </span>
      </div>

      {serves.length > 0 && <p className="meta mt-2.5">Suits {serves.join(", ")}</p>}

      {place.unknown_fields.length > 0 && (
        <p className="meta mt-2">
          Not confirmed: {place.unknown_fields.join(", ")}
        </p>
      )}

      {place.sources.length > 0 && (
        <div className="mt-3">
          <button className="meta underline underline-offset-2" onClick={() => setOpen(!open)}>
            {open ? "Hide" : `${place.sources.length} source${place.sources.length === 1 ? "" : "s"}`}
          </button>
          {open && (
            <ul className="mt-2 space-y-1">
              {place.sources.map((s, i) => (
                <li key={i} className="text-[12.5px]">
                  {s.url ? (
                    <a
                      className="text-[var(--color-teal)] underline underline-offset-2"
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {s.title ?? s.url}
                    </a>
                  ) : (
                    <span className="meta">{s.title ?? "untitled source"}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- Plan */

type Proposal = {
  change_request_id: string;
  understood_as: string;
  changes: { kind: string; description: string; day: number | null }[];
  cannot_satisfy: string[];
  proposed: { validated: { days: Day[] } };
  validation: Validation;
};

function PlanTab({
  state, call, busy, id,
}: {
  state: TripState;
  call: (p: string, i: RequestInit, l: string) => Promise<unknown>;
  busy: string | null;
  id: string;
}) {
  const [instruction, setInstruction] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const it = state.itinerary;

  const placeCoords = useMemo(() => {
    const m = new Map<string, { lat: number; lon: number }>();
    for (const p of state.places) {
      if (p.latitude != null && p.longitude != null) m.set(p.id, { lat: p.latitude, lon: p.longitude });
    }
    return m;
  }, [state.places]);

  const mapStops = useMemo(() => {
    if (!it) return [];
    const out: { name: string; lat: number; lon: number; order: number; day: number }[] = [];
    for (const d of it.validated.days) {
      let order = 0;
      for (const s of d.stops) {
        const c = placeCoords.get(s.place_id);
        order += 1;
        if (c) out.push({ name: s.place_name, lat: c.lat, lon: c.lon, order, day: d.day });
      }
    }
    return out;
  }, [it, placeCoords]);

  const nameOf = (mid: string) => state.members.find((m) => m.id === mid)?.name ?? mid;

  if (!it) {
    const shortlisted = state.places.filter((p) => p.shortlisted).length;
    return (
      <div className="card">
        <h3 className="text-[16px] font-semibold">No itinerary yet</h3>
        <p className="meta mt-1.5">
          {state.preferences.length === 0
            ? "Add the group's preferences first."
            : state.places.length === 0
              ? "Research activities first."
              : shortlisted > 0
                ? `Roamly will plan from your ${shortlisted} shortlisted activities.`
                : `Nothing is shortlisted, so Roamly will plan from all ${state.places.length} researched activities.`}
        </p>
        <button
          className="btn btn-primary mt-5"
          disabled={!!busy || state.preferences.length === 0 || state.places.length === 0}
          onClick={() => call(`/api/trips/${id}/itinerary`, { method: "POST" }, "generate")}
        >
          {busy === "generate" ? "Planning and checking…" : "Generate itinerary"}
        </button>
        {busy === "generate" && (
          <p className="meta mt-3">
            Reconciling the group, drafting a plan, then checking it against the clock and
            the budget.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-5">
        <StatusBanner v={it.validation} nameOf={nameOf} />

        {it.validated.days.map((d) => (
          <div key={d.day} className="card">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[16px] font-semibold">
                Day {d.day}
                {d.theme && <span className="ml-2 font-normal text-[var(--color-muted)]">{d.theme}</span>}
              </h3>
              <span className="meta">
                {d.day_known_cost_min === 0 && d.day_known_cost_max === 0
                  ? "no confirmed prices"
                  : `${INR(d.day_known_cost_min)}–${INR(d.day_known_cost_max)} pp known`}
              </span>
            </div>

            <ol className="mt-4 space-y-0">
              {d.stops.map((s, i) => (
                <li key={`${s.place_id}-${i}`}>
                  {s.travel_minutes_from_previous != null && (
                    <p className="meta py-1.5 pl-[76px]">
                      ≈ {s.travel_minutes_from_previous} min travel (estimated)
                    </p>
                  )}
                  <div className="flex gap-4 border-l-2 border-[var(--color-line)] pl-4">
                    <span className="w-[56px] shrink-0 pt-0.5 text-[13px] font-semibold tabular-nums">
                      {s.start_time}
                    </span>
                    <div className="min-w-0 flex-1 pb-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[14.5px] font-semibold">{s.place_name}</p>
                        {s.optional && <span className="chip">optional</span>}
                        {!s.cost_known && <span className="chip chip-warn">price unknown</span>}
                        {s.verification_status === "unverified" && (
                          <span className="chip chip-err">unverified</span>
                        )}
                      </div>
                      <p className="meta mt-0.5">
                        {s.start_time}–{s.end_time} · {Math.round(s.duration_minutes / 60 * 10) / 10} h
                        {s.cost_known &&
                          ` · ${s.cost_min != null && s.cost_max != null && s.cost_min !== s.cost_max
                            ? `${INR(s.cost_min)}–${INR(s.cost_max)}`
                            : INR((s.cost_min ?? s.cost_max)!)} pp`}
                      </p>
                      <p className="mt-1.5 text-[13.5px] leading-relaxed">{s.why}</p>
                      {s.serves_members.length > 0 && (
                        <p className="meta mt-1">For {s.serves_members.map(nameOf).join(", ")}</p>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ))}

        {it.validated.tradeoffs.length > 0 && (
          <div className="card">
            <h3 className="text-[15px] font-semibold">What the group gives up</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px]">
              {it.validated.tradeoffs.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </div>
        )}
      </div>

      <aside className="space-y-5">
        <div className="card p-0 overflow-hidden">
          <div className="h-[280px] p-3">
            <TripMap stops={mapStops} />
          </div>
          <div className="border-t border-[var(--color-line)] px-4 py-2.5">
            <p className="meta">
              {mapStops.length} of{" "}
              {it.validated.days.reduce((n, d) => n + d.stops.length, 0)} stops have
              confirmed coordinates. Travel times are straight-line estimates, not road
              routing.
            </p>
          </div>
        </div>

        <CostPanel v={it.validation} groupSize={state.trip.group_size} />

        <div className="card">
          <h3 className="text-[15px] font-semibold">Change the plan</h3>
          <textarea
            className="field mt-3 min-h-[80px] resize-y"
            placeholder="day 2 is too packed, drop something"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
          />
          <button
            className="btn btn-primary mt-3 w-full"
            disabled={!!busy || !instruction.trim()}
            onClick={async () => {
              const data = (await call(
                `/api/trips/${id}/revisions`,
                { method: "POST", body: JSON.stringify({ instruction }) },
                "revise",
              )) as Proposal | null;
              if (data) setProposal(data);
            }}
          >
            {busy === "revise" ? "Working out the change…" : "Preview change"}
          </button>
          <p className="meta mt-2">
            Nothing changes until you approve it.
          </p>
        </div>

        {proposal && (
          <ChangePreview
            p={proposal}
            busy={busy}
            onApply={async () => {
              await call(
                `/api/trips/${id}/revisions/${proposal.change_request_id}`,
                { method: "PATCH", body: JSON.stringify({ action: "apply" }) },
                "apply",
              );
              setProposal(null);
              setInstruction("");
            }}
            onReject={async () => {
              await call(
                `/api/trips/${id}/revisions/${proposal.change_request_id}`,
                { method: "PATCH", body: JSON.stringify({ action: "reject" }) },
                "reject",
              );
              setProposal(null);
            }}
          />
        )}
      </aside>
    </div>
  );
}

function StatusBanner({ v, nameOf }: { v: Validation; nameOf: (m: string) => string }) {
  const blocking = v.issues.filter((i) => i.severity === "blocking");
  const warnings = v.issues.filter((i) => i.severity === "warning");

  if (v.validation_status === "infeasible") {
    return (
      <div className="rounded-[12px] border border-[#edcfcf] bg-[#fdf1f1] px-4 py-3.5">
        <p className="text-[14px] font-semibold text-[var(--color-err)]">
          This plan does not hold up
        </p>
        <p className="meta mt-1">
          Roamly checked the schedule itself and found problems it could not repair. The
          plan is shown anyway so you can see what broke.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px]">
          {blocking.map((i, n) => <li key={n}>{i.message}</li>)}
        </ul>
      </div>
    );
  }

  return (
    <div className="rounded-[12px] border border-[var(--color-line)] bg-white px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`chip ${v.validation_status === "ok" ? "chip-ok" : "chip-warn"}`}>
          {v.validation_status === "ok" ? "schedule checks out" : "needs verification"}
        </span>
        {v.least_served_member && (
          <span className="chip">least served: {nameOf(v.least_served_member)}</span>
        )}
      </div>
      {v.validation_status !== "ok" && (
        <p className="meta mt-2">
          The timings and the arithmetic are sound, but some facts in this plan were not
          confirmed against a source. Check anything that matters before you book.
        </p>
      )}
      {warnings.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px] text-[var(--color-warn)]">
          {warnings.map((i, n) => <li key={n}>{i.message}</li>)}
        </ul>
      )}
    </div>
  );
}

function CostPanel({ v, groupSize }: { v: Validation; groupSize: number | null }) {
  const g = groupSize ?? 1;
  const over = v.budget_total != null && v.known_cost_max * g > v.budget_total;

  return (
    <div className="card">
      <h3 className="text-[15px] font-semibold">Cost</h3>
      <div className="mt-3 space-y-1.5 text-[13.5px]">
        <div className="flex justify-between">
          <span className="text-[var(--color-muted)]">Known, per person</span>
          <span className="font-semibold tabular-nums">
            {v.known_cost_min === v.known_cost_max
              ? INR(v.known_cost_max)
              : `${INR(v.known_cost_min)}–${INR(v.known_cost_max)}`}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-muted)]">Known, group of {g}</span>
          <span className="font-semibold tabular-nums">{INR(v.known_cost_max * g)}</span>
        </div>
        {v.budget_total != null && (
          <div className="flex justify-between border-t border-[var(--color-line)] pt-1.5">
            <span className="text-[var(--color-muted)]">Budget</span>
            <span className={`font-semibold tabular-nums ${over ? "text-[var(--color-err)]" : ""}`}>
              {INR(v.budget_total)}
            </span>
          </div>
        )}
      </div>

      {v.has_unpriced_items && (
        <div className="mt-3 rounded-[8px] bg-[#fdf7ee] px-3 py-2">
          <p className="text-[12.5px] leading-relaxed text-[var(--color-warn)]">
            <strong>This is not the trip total.</strong> {v.unpriced_item_count} activit
            {v.unpriced_item_count === 1 ? "y has" : "ies have"} no confirmed price, and
            food, stay and transport are not counted at all.
          </p>
        </div>
      )}
    </div>
  );
}

function ChangePreview({
  p, busy, onApply, onReject,
}: {
  p: Proposal;
  busy: string | null;
  onApply: () => void;
  onReject: () => void;
}) {
  return (
    <div className="card border-[var(--color-teal)]">
      <h3 className="text-[15px] font-semibold">Proposed change</h3>
      <p className="meta mt-2">Roamly understood this as:</p>
      <p className="mt-1 text-[13.5px] italic">“{p.understood_as}”</p>

      <ul className="mt-3 space-y-1.5 text-[13.5px]">
        {p.changes.map((c, i) => (
          <li key={i} className="flex gap-2">
            <span
              className={`chip shrink-0 ${
                c.kind === "removed" ? "chip-err" : c.kind === "added" ? "chip-ok" : ""
              }`}
            >
              {c.kind}
            </span>
            <span>{c.description}</span>
          </li>
        ))}
      </ul>

      {p.cannot_satisfy.length > 0 && (
        <div className="mt-3 rounded-[8px] border border-[#edcfcf] bg-[#fdf1f1] px-3 py-2">
          <p className="text-[12.5px] font-semibold text-[var(--color-err)]">
            Could not do:
          </p>
          <ul className="list-disc pl-4 text-[13px]">
            {p.cannot_satisfy.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </div>
      )}

      {p.validation.validation_status === "infeasible" && (
        <p className="mt-3 text-[13px] text-[var(--color-err)]">
          Warning: the revised plan fails validation.
        </p>
      )}

      <div className="mt-4 flex gap-2">
        <button className="btn btn-primary flex-1" disabled={!!busy} onClick={onApply}>
          {busy === "apply" ? "Applying…" : "Apply"}
        </button>
        <button className="btn btn-quiet" disabled={!!busy} onClick={onReject}>
          Discard
        </button>
      </div>
    </div>
  );
}
