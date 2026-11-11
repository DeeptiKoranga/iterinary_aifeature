"use client";

import type { Day, Stop } from "@/components/types";

const INR = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function costLabel(s: Stop): string | null {
  if (!s.cost_known) return null;
  if (s.cost_min != null && s.cost_max != null && s.cost_min !== s.cost_max) {
    return `${INR(s.cost_min)}–${INR(s.cost_max)}`;
  }
  return INR((s.cost_min ?? s.cost_max)!);
}

/**
 * The day as a rail (Screen 6). Times sit in a left gutter on a shared
 * baseline; the spine is continuous through stops and dashed through travel,
 * so the day's density is something you see rather than read.
 *
 * Stops are not cards here. Cards are for comparing things side by side, which
 * is Explore's job; the timeline's job is sequence.
 */
export default function Timeline({
  day,
  nameOf,
  activeStop,
  onHoverStop,
  onOpenStop,
  onReplace,
  onRemove,
  busy,
}: {
  day: Day;
  nameOf: (memberId: string) => string;
  activeStop: string | null;
  onHoverStop: (placeId: string | null) => void;
  onOpenStop: (stop: Stop) => void;
  onReplace: (stop: Stop) => void;
  onRemove: (stop: Stop) => void;
  busy: boolean;
}) {
  if (day.stops.length === 0) {
    return (
      <p className="meta py-8 text-center">
        Nothing is scheduled on this day yet.
      </p>
    );
  }

  return (
    <div className="rail">
      {day.stops.map((s, i) => {
        const cost = costLabel(s);
        const unverified = s.verification_status === "unverified";
        const active = activeStop === s.place_id;
        const serves = s.serves_members.map(nameOf).filter(Boolean);

        return (
          <div key={`${s.place_id}-${i}`}>
            {s.travel_minutes_from_previous != null && (
              <div className="rail-gap">
                <p className="py-1.5 text-[12px] text-[var(--color-muted)]">
                  about {s.travel_minutes_from_previous} min between, estimated
                </p>
              </div>
            )}

            <div
              className={`rail-stop ${unverified ? "is-unverified" : ""} ${
                active ? "stop-active" : ""
              }`}
              onMouseEnter={() => onHoverStop(s.place_id)}
              onMouseLeave={() => onHoverStop(null)}
            >
              <span className="rail-time">{s.start_time}</span>

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <button
                    onClick={() => onOpenStop(s)}
                    className="text-left text-[15.5px] font-semibold leading-snug hover:text-[var(--color-teal)]"
                  >
                    {s.place_name}
                  </button>

                  <p className="mt-0.5 text-[12.5px] tabular-nums text-[var(--color-muted)]">
                    until {s.end_time}
                    {s.duration_minutes
                      ? `, ${Math.round((s.duration_minutes / 60) * 10) / 10} hours`
                      : ""}
                    {cost ? `, ${cost} each` : ", price not known"}
                  </p>
                </div>

                {s.optional && (
                  <span className="chip shrink-0" title="Not everyone joins this">
                    optional
                  </span>
                )}
              </div>

              <p className="mt-2 max-w-[62ch] text-[13.5px] leading-relaxed">{s.why}</p>

              {serves.length > 0 && (
                <p className="mt-1.5 text-[12.5px] text-[var(--color-muted)]">
                  Picked for {serves.join(", ")}
                </p>
              )}

              {/* Actions appear on hover or keyboard focus, never permanently
                  on every row (Screen 6 asks for exactly this). */}
              <div
                className={`mt-2.5 flex flex-wrap gap-1.5 transition-opacity ${
                  active ? "opacity-100" : "opacity-0 focus-within:opacity-100"
                }`}
              >
                <button
                  className="rounded-md px-2 py-1 text-[12.5px] text-[var(--color-muted)] hover:bg-[#eef1ef] hover:text-[var(--color-ink)]"
                  onClick={() => onOpenStop(s)}
                >
                  Details
                </button>
                <button
                  className="rounded-md px-2 py-1 text-[12.5px] text-[var(--color-muted)] hover:bg-[#eef1ef] hover:text-[var(--color-ink)] disabled:opacity-40"
                  disabled={busy}
                  onClick={() => onReplace(s)}
                >
                  Replace
                </button>
                <button
                  className="rounded-md px-2 py-1 text-[12.5px] text-[var(--color-muted)] hover:bg-[#fdf1f1] hover:text-[var(--color-err)] disabled:opacity-40"
                  disabled={busy}
                  onClick={() => onRemove(s)}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
