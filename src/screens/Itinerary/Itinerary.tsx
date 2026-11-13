import { useMemo, useState } from "react";
import { Button, Card, Avatar, Tabs, PlaceImage } from "../../components/primitives";
import { Car, Lock, Pin, PinOff, Wallet, Clock, Sparkles, MapPin } from "lucide-react";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import { RouteMap } from "../../components/domain/RouteMap";
import { EveryoneView } from "./EveryoneView";
import { CostPanel } from "./CostPanel";
import { ReoptimisePreview } from "./ReoptimisePreview";
import "./Itinerary.css";
import { breakdownFor, type PlanDiff } from "../../optimizer/costs";
import type { Itinerary as ItineraryData, ScheduledItem } from "../../types/itinerary";
import type { Trip } from "../../types/domain";

type View = "group" | "everyone" | "mine";

const KIND_TONE: Record<ScheduledItem["kind"], string> = {
  activity: "border-line bg-paper",
  travel: "",
  meal: "border-line bg-sage/30",
  free: "border-dashed border-line bg-transparent",
  booking: "border-warn/35 bg-warn-soft/40",
  work: "border-line bg-[color-mix(in_srgb,var(--color-line)_30%,transparent)]",
};

interface ItineraryProps {
  trip: Trip;
  itinerary: ItineraryData;
  currentUser: string;
  budgetPerPersonInr: number | null;
  home: { lat: number; lon: number } | null;
  isHost: boolean;
  hostName: string;
  reoptimising: boolean;
  diff: PlanDiff | null;
  onReoptimise: () => void;
  onKeepPlan: () => void;
  onApplyPlan: () => void;
  onToggleLock: (placeId: string) => void;
  onApprove: () => void;
}

export function Itinerary({
  trip,
  itinerary,
  currentUser,
  budgetPerPersonInr,
  home,
  isHost,
  hostName,
  reoptimising,
  diff,
  onReoptimise,
  onKeepPlan,
  onApplyPlan,
  onToggleLock,
  onApprove,
}: ItineraryProps) {
  const [dayIndex, setDayIndex] = useState(0);
  const [view, setView] = useState<View>("group");
  const [showCosts, setShowCosts] = useState(false);

  const day = itinerary.days[Math.min(dayIndex, itinerary.days.length - 1)];
  const s = itinerary.summary;
  const participants = trip.participants.map((p) => p.name);

  const breakdown = useMemo(
    () => breakdownFor(itinerary.days, participants.length, budgetPerPersonInr),
    [itinerary.days, participants.length, budgetPerPersonInr],
  );

  const items = (day?.items ?? []).filter(
    (i) => view !== "mine" || i.participants.includes(currentUser),
  );

  return (
    <>
      <ScreenShell hasStickyBar>
        <JourneyProgress current="plan" />

        <header className="itinerary-header">
          <div className="itinerary-title">
            <p className="label-eyebrow">{trip.destination.name} · {trip.dateLabel}</p>
            <h1>Your trip.<br /><em>All coming together.</em></h1>
            <p className="mt-2 max-w-[52ch] text-body text-muted-strong">
              Built around what everyone voted for and what can&rsquo;t be moved.
            </p>
          </div>
          <div className="itinerary-header-actions">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex -space-x-2">{participants.slice(0, 4).map((n) => <Avatar key={n} name={n} ringed />)}</span>
              <span className="text-small">{participants.length} {participants.length === 1 ? "traveller" : "travellers"}<br /><span className="text-muted-strong">{itinerary.days.length} {itinerary.days.length === 1 ? "day" : "days"} together</span></span>
            </div>
            <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setShowCosts((v) => !v)}>
              {showCosts ? "Hide the costs" : "What it costs"}
            </Button>
            {isHost && (
              <Button variant="secondary" onClick={onReoptimise} disabled={reoptimising}>
                {reoptimising ? "Working…" : "Try another way"}
              </Button>
            )}
            </div>
          </div>
        </header>

        <div className="itinerary-stats">
          <Stat label="Each, roughly" value={`₹${s.costPerPersonInr.toLocaleString("en-IN")}`} />
          <Stat label="Travelling" value={formatMin(s.travelMin)} />
          <Stat label="Route" value={`${s.distanceKm} km`} />
          <Stat label="Top picks in" value={`${s.topVotedCovered} of ${s.topVotedTotal}`} />
        </div>

        {showCosts && (
          <div className="mt-5">
            <CostPanel breakdown={breakdown} groupSize={participants.length} />
          </div>
        )}

        <div className="itinerary-controls">
          <div><p className="label-eyebrow mb-2">Turn the page</p>
          <Tabs
            label="Day"
            active={String(dayIndex)}
            onChange={(id) => setDayIndex(Number(id))}
            items={itinerary.days.map((d, i) => ({ id: String(i), label: `Day ${d.dayNumber}` }))}
          />
          </div>
          <div><p className="label-eyebrow mb-2">Make it yours</p>
          <Tabs
            label="View"
            active={view}
            onChange={setView}
            items={[
              { id: "group", label: "Group" },
              { id: "everyone", label: "Everyone" },
              { id: "mine", label: "My day" },
            ]}
          />
          </div>
        </div>

        {day && <div className="itinerary-day-heading"><h2>Day {day.dayNumber}<span> / {day.date}</span></h2><p>{view === "mine" ? `${currentUser}’s day` : view === "everyone" ? "A little space for everyone" : "The group’s day out"}</p></div>}

        {view === "everyone" ? (
          <div className="mt-6">
            {day && <EveryoneView day={day} participants={participants} />}
          </div>
        ) : (
          <div className="itinerary-workspace mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
            <ol className="itinerary-timeline flex flex-col gap-4">
              {items.map((item, i) => (
                <li
                  key={item.id}
                  className={`itinerary-stop enter-rise ${item.kind === "travel" ? "itinerary-travel" : ""}`}
                  style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}
                >
                  {item.kind === "travel" ? (
                    <div className="flex items-center gap-2.5 py-1 pl-4 text-small text-muted-strong">
                      <span className="flex size-6 items-center justify-center rounded-full bg-sage/60">
                        <Car strokeWidth={1.75} className="size-3.5 text-forest" />
                      </span>
                      <span className="h-px w-5 bg-line" aria-hidden="true" />
                      <span>
                        {item.start}–{item.end} · {item.title}
                        {item.distanceKm !== undefined ? ` · ${item.distanceKm} km` : ""}
                      </span>
                    </div>
                  ) : (
                    <Card className={`itinerary-stop-card p-[var(--spacing-card-tight)] ${KIND_TONE[item.kind]}`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        {item.place && (
                          <PlaceImage
                            src={item.place.photoUrl}
                            alt={item.title}
                            category={item.place.category}
                            seed={item.place.id}
                            attribution={item.place.photoAttribution}
                            className="itinerary-stop-image shrink-0 overflow-hidden rounded-[16px]"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="inline-flex items-center gap-1.5 text-small text-muted-strong">
                            <Clock strokeWidth={1.75} className="size-3.5" />
                            {item.start}–{item.end}
                          </p>
                          <h3 className="mt-0.5 text-h3 font-semibold text-ink">{item.title}</h3>
                          {item.place?.address && (
                            <p className="mt-0.5 inline-flex items-start gap-1 truncate text-small text-muted-strong">
                              <MapPin strokeWidth={1.75} className="mt-0.5 size-3 shrink-0" />
                              {item.place.address}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {item.locked && (
                            <span className="inline-flex items-center gap-1 text-micro font-semibold text-warn">
                              <Lock strokeWidth={2} className="size-3" />
                              Pinned
                            </span>
                          )}
                          <span className="flex -space-x-2">
                            {item.participants.map((n) => (
                              <Avatar key={n} name={n} size="sm" ringed />
                            ))}
                          </span>
                        </div>
                      </div>

                      {item.why && item.why.length > 0 && (
                        <ul className="mt-3 flex flex-col gap-1">
                          {item.why.map((w) => (
                            <li key={w} className="text-small text-muted-strong">
                              {w}
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        {item.estCostInr !== undefined && item.estCostInr > 0 ? (
                          <span className="inline-flex items-center gap-1.5 text-small text-muted-strong">
                            <Wallet strokeWidth={1.75} className="size-3.5" />
                            About ₹{item.estCostInr.toLocaleString("en-IN")} each — an estimate
                          </span>
                        ) : (
                          <span />
                        )}
                        {isHost && item.place && item.kind === "activity" && (
                          <button
                            onClick={() => onToggleLock(item.place!.id)}
                            aria-pressed={item.locked ?? false}
                            className="inline-flex items-center gap-1.5 text-small text-accent"
                          >
                            {item.locked ? (
                              <PinOff strokeWidth={2} className="size-3.5" />
                            ) : (
                              <Pin strokeWidth={2} className="size-3.5" />
                            )}
                            {item.locked ? "Unpin" : "Pin this"}
                          </button>
                        )}
                      </div>
                    </Card>
                  )}
                </li>
              ))}
            </ol>

            <aside className="itinerary-sidebar flex flex-col gap-4">
              <div className="itinerary-map-panel">
                <div className="flex items-center justify-between px-5 py-4"><h2 className="text-body font-medium">A day, mapped out</h2><MapPin className="size-4 text-accent" /></div>
                {day && <RouteMap day={day} home={home} />}
              </div>

              <Card className="itinerary-plan-note p-[var(--spacing-card)]">
                <h2 className="label-eyebrow inline-flex items-center gap-1.5">
                  <Sparkles strokeWidth={2} className="size-3.5" />
                  How this was put together
                </h2>
                <ul className="mt-3 flex flex-col gap-2 text-small text-muted-strong">
                  <li>
                    {formatMin(s.travelSavedMin)} saved by grouping stops that are near each
                    other
                  </li>
                  <li>
                    {s.topVotedCovered} of {s.topVotedTotal} of the group&rsquo;s picks fitted in
                  </li>
                  <li>Everything that can&rsquo;t be moved was placed first</li>
                  <li>{day ? `${day.distanceKm} km on this day` : ""}</li>
                </ul>
              </Card>
            </aside>
          </div>
        )}
        {itinerary.unscheduled.length > 0 && (
          <Card className="itinerary-unscheduled mt-6 p-[var(--spacing-card)]">
            <h2 className="label-eyebrow">Still to arrange</h2>
            <ul className="mt-3 flex flex-col gap-1">
              {itinerary.unscheduled.map((u) => (
                <li key={u.placeId} className="text-small text-muted-strong">
                  <span className="text-ink">{u.name}</span> &mdash; {u.reason}
                </li>
              ))}
            </ul>
          </Card>
        )}

      </ScreenShell>

      <StickyActionBar
        summary={
          <div className="flex items-center gap-3">
            <span className="flex -space-x-2">
              {participants.map((n) => (
                <Avatar key={n} name={n} size="sm" ringed />
              ))}
            </span>
            <p className="text-small text-muted-strong">
              {s.topVotedCovered} of {s.topVotedTotal} picks in · ₹
              {breakdown.perPersonInr.toLocaleString("en-IN")} each
            </p>
          </div>
        }
      >
        <Button fullWidth onClick={onApprove} disabled={!isHost}>
          {isHost ? "This looks good" : `${hostName} approves the plan`}
        </Button>
      </StickyActionBar>

      <ReoptimisePreview
        open={reoptimising || diff !== null}
        diff={diff}
        busy={reoptimising}
        onKeep={onKeepPlan}
        onApply={onApplyPlan}
      />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="itinerary-stat">
      <p className="label-eyebrow">{label}</p>
      <p className="mt-1 text-h3 font-semibold tabular-nums text-ink">{value}</p>
    </div>
  );
}

function formatMin(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m}`;
}
