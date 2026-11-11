"use client";

import type { Day } from "@/components/types";

/**
 * Screen 6 asks for a day selector. Rather than anonymous pills, each day shows
 * its own shape -- stop count and a bar sized by hours committed -- so choosing
 * a day is an informed choice and an overloaded day is visible before you open
 * it.
 */
export default function DaySelector({
  days,
  selected,
  onSelect,
}: {
  days: Day[];
  selected: number;
  onSelect: (day: number) => void;
}) {
  const hoursFor = (d: Day) =>
    d.stops.reduce((n, s) => n + (s.duration_minutes || 0), 0) / 60;
  const busiest = Math.max(1, ...days.map(hoursFor));

  return (
    <div
      className="flex gap-2 overflow-x-auto pb-1"
      role="tablist"
      aria-label="Trip days"
    >
      {days.map((d) => {
        const hours = hoursFor(d);
        const active = d.day === selected;
        const unpriced = d.stops.some((s) => !s.cost_known);
        return (
          <button
            key={d.day}
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(d.day)}
            className={[
              "min-w-[116px] flex-1 shrink-0 rounded-[12px] border px-3.5 py-3 text-left transition-colors",
              active
                ? "border-[var(--color-teal)] bg-white"
                : "border-[var(--color-line)] bg-transparent hover:bg-white/60",
            ].join(" ")}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={`text-[14.5px] font-semibold ${
                  active ? "text-[var(--color-teal)]" : ""
                }`}
              >
                Day {d.day}
              </span>
              <span className="text-[12px] tabular-nums text-[var(--color-muted)]">
                {d.stops.length}
              </span>
            </div>

            {d.theme && (
              <p className="mt-0.5 truncate text-[12px] text-[var(--color-muted)]">
                {d.theme}
              </p>
            )}

            {/* Bar length is hours committed, relative to the fullest day. */}
            <div className="mt-2.5 h-[3px] w-full overflow-hidden rounded-full bg-[var(--color-line)]">
              <div
                className={active ? "h-full bg-[var(--color-teal)]" : "h-full bg-[#b9c2bd]"}
                style={{ width: `${Math.max(6, (hours / busiest) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11.5px] tabular-nums text-[var(--color-muted)]">
              {hours ? `${Math.round(hours * 10) / 10}h planned` : "nothing yet"}
              {unpriced && " · some prices unknown"}
            </p>
          </button>
        );
      })}
    </div>
  );
}
