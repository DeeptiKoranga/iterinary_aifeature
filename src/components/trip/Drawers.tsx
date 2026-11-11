"use client";

import Drawer from "@/components/ui/Drawer";
import type { Day, Place, Stop, Validation } from "@/components/types";

const INR = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** Level 2 and 3 detail, per the progressive hierarchy in §5. */
export function ActivityDetailsDrawer({
  place,
  stop,
  nameOf,
  onClose,
}: {
  place: Place | null;
  stop: Stop | null;
  nameOf: (id: string) => string;
  onClose: () => void;
}) {
  const open = Boolean(place);
  if (!place) return <Drawer open={false} onClose={onClose} title="" children={null} />;

  const cost =
    place.cost_min == null && place.cost_max == null
      ? null
      : place.cost_min != null && place.cost_max != null && place.cost_min !== place.cost_max
        ? `${INR(place.cost_min)}–${INR(place.cost_max)}`
        : INR((place.cost_min ?? place.cost_max)!);

  const serves = place.matches_members.map(nameOf).filter(Boolean);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={place.name}
      subtitle={place.category ?? undefined}
    >
      {stop && (
        <p className="mb-4 text-[13.5px] tabular-nums text-[var(--color-muted)]">
          Scheduled {stop.start_time} to {stop.end_time}
        </p>
      )}

      {place.description && (
        <p className="text-[14px] leading-relaxed">{place.description}</p>
      )}

      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-[13.5px]">
        <dt className="text-[var(--color-muted)]">Costs</dt>
        <dd className={cost ? "font-medium" : "italic text-[var(--color-muted)]"}>
          {cost ? `${cost} per person` : "not established"}
        </dd>

        <dt className="text-[var(--color-muted)]">Takes</dt>
        <dd
          className={
            place.estimated_duration_minutes ? "font-medium" : "italic text-[var(--color-muted)]"
          }
        >
          {place.estimated_duration_minutes
            ? `about ${Math.round((place.estimated_duration_minutes / 60) * 10) / 10} hours`
            : "not established"}
        </dd>

        <dt className="text-[var(--color-muted)]">Where</dt>
        <dd
          className={
            place.latitude != null ? "font-medium tabular-nums" : "italic text-[var(--color-muted)]"
          }
        >
          {place.latitude != null
            ? `${place.latitude.toFixed(3)}, ${place.longitude!.toFixed(3)}`
            : "coordinates not established"}
        </dd>

        {serves.length > 0 && (
          <>
            <dt className="text-[var(--color-muted)]">Suits</dt>
            <dd className="font-medium">{serves.join(", ")}</dd>
          </>
        )}
      </dl>

      {/* Level 3: how far to trust any of the above. */}
      <section className="mt-6 rounded-[12px] border border-[var(--color-line)] p-4">
        <h3 className="text-[13.5px] font-semibold">How far this is confirmed</h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--color-muted)]">
          {place.verification_status === "verified"
            ? "The key facts here came from sources we read."
            : place.verification_status === "partial"
              ? "Some facts came from sources we read; the rest did not."
              : "None of this was confirmed against a source. Check anything that matters."}
        </p>

        {place.unknown_fields.length > 0 && (
          <p className="mt-2.5 text-[13px]">
            <span className="text-[var(--color-muted)]">Still unknown: </span>
            {place.unknown_fields.join(", ")}
          </p>
        )}

        {place.sources.length > 0 ? (
          <ul className="mt-3 space-y-1.5">
            {place.sources.map((s, i) => (
              <li key={i} className="text-[13px] leading-snug">
                {s.url ? (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--color-teal)] underline underline-offset-2"
                  >
                    {s.title ?? s.url}
                  </a>
                ) : (
                  <span className="text-[var(--color-muted)]">{s.title ?? "untitled source"}</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[13px] italic text-[var(--color-muted)]">No sources recorded.</p>
        )}
      </section>
    </Drawer>
  );
}

/** Screen 9. Unknown costs are never counted as zero. */
export function CostBreakdownDrawer({
  open,
  onClose,
  validation,
  days,
  groupSize,
}: {
  open: boolean;
  onClose: () => void;
  validation: Validation;
  days: Day[];
  groupSize: number | null;
}) {
  const g = groupSize ?? 1;
  const over = validation.budget_total != null && validation.known_cost_max * g > validation.budget_total;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="What this trip costs"
      subtitle="Activities only, for the whole group"
    >
      <div className="space-y-1">
        {days.map((d) => {
          // "Free" and "unknown" are opposites, and the whole product rests on
          // not confusing them. A day whose prices are all confirmed at zero
          // costs nothing; a day with no confirmed prices tells us nothing.
          const priced = d.stops.filter((s) => s.cost_known).length;
          const unpriced = d.stops.length - priced;
          return (
            <div key={d.day} className="flex items-baseline justify-between gap-4 py-1.5 text-[13.5px]">
              <span>
                Day {d.day}
                {priced > 0 && unpriced > 0 && (
                  <span className="ml-1.5 text-[12px] text-[var(--color-muted)]">
                    {unpriced} without a price
                  </span>
                )}
              </span>
              <span className="shrink-0 tabular-nums">
                {priced === 0 ? (
                  <span className="italic text-[var(--color-muted)]">no prices known</span>
                ) : d.day_known_cost_max === 0 ? (
                  <span title="Confirmed free, not unknown">free</span>
                ) : d.day_known_cost_min === d.day_known_cost_max ? (
                  INR(d.day_known_cost_max * g)
                ) : (
                  `${INR(d.day_known_cost_min * g)}–${INR(d.day_known_cost_max * g)}`
                )}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-3 border-t border-[var(--color-line)] pt-3">
        <div className="flex items-baseline justify-between text-[15px] font-semibold">
          <span>Known so far</span>
          <span className="tabular-nums">{INR(validation.known_cost_max * g)}</span>
        </div>
        <p className="meta mt-1">
          {INR(validation.known_cost_max)} each, across {g} {g === 1 ? "person" : "people"}
        </p>

        {validation.budget_total != null && (
          <div className="mt-3 flex items-baseline justify-between text-[13.5px]">
            <span className="text-[var(--color-muted)]">Your budget</span>
            <span
              className={`font-semibold tabular-nums ${over ? "text-[var(--color-err)]" : ""}`}
            >
              {INR(validation.budget_total)}
            </span>
          </div>
        )}
      </div>

      {/* The categories the spec lists that this build genuinely cannot price. */}
      <section className="mt-5">
        <h3 className="text-[13.5px] font-semibold">Not counted here</h3>
        <ul className="mt-2 space-y-1.5 text-[13.5px] text-[var(--color-muted)]">
          {validation.unpriced_item_count > 0 && (
            <li>
              {validation.unpriced_item_count}{" "}
              {validation.unpriced_item_count === 1 ? "activity has" : "activities have"} no
              confirmed price
            </li>
          )}
          <li>Getting there and back</li>
          <li>Where you stay</li>
          <li>Food outside booked activities</li>
          <li>Local transport between stops</li>
        </ul>
      </section>

      {validation.has_unpriced_items && (
        <p className="mt-5 rounded-[10px] bg-[var(--color-sand)] px-4 py-3 text-[13px] leading-relaxed">
          <strong className="font-semibold">This is not the trip total.</strong> It covers only
          the activity prices we could confirm. Treat it as a floor, not an estimate of the
          whole trip.
        </p>
      )}
    </Drawer>
  );
}
