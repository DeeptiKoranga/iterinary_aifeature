import { Car, Utensils, Ticket, CalendarCheck, Lock, type LucideIcon } from "lucide-react";
import { Card } from "../../components/primitives";
import type { CostBreakdown, CostCategory } from "../../optimizer/costs";

const LOOK: Record<CostCategory, { Icon: LucideIcon; bar: string }> = {
  travel: { Icon: Car, bar: "bg-accent" },
  food: { Icon: Utensils, bar: "bg-forest" },
  activities: { Icon: Ticket, bar: "bg-sage" },
  bookings: { Icon: CalendarCheck, bar: "bg-warn/70" },
};

interface CostPanelProps {
  breakdown: CostBreakdown;
  groupSize: number;
}

/**
 * What the trip comes to.
 *
 * One stacked bar rather than a chart: the question people actually ask is
 * "where is the money going", and proportions answer that faster than axes
 * do. Everything here is an estimate except a booking, and the two are
 * labelled differently because that difference matters.
 */
export function CostPanel({ breakdown, groupSize }: CostPanelProps) {
  const over = breakdown.remainingPerPersonInr !== null && breakdown.remainingPerPersonInr < 0;
  const total = Math.max(1, breakdown.perPersonInr);

  return (
    <Card className="itinerary-costs p-[var(--spacing-card)]">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="label-eyebrow">What it comes to</h2>
        <p className="text-small text-muted-strong">
          ₹{breakdown.groupInr.toLocaleString("en-IN")} for {groupSize}
        </p>
      </div>

      <p className="itinerary-cost-total mt-2 text-h1 font-medium tabular-nums">
        ₹{breakdown.perPersonInr.toLocaleString("en-IN")}
        <span className="ml-2 text-body font-normal text-muted-strong">each</span>
      </p>

      {breakdown.remainingPerPersonInr !== null && (
        <p className={`mt-1 text-small ${over ? "text-warn" : "text-muted-strong"}`}>
          {over
            ? `₹${Math.abs(breakdown.remainingPerPersonInr).toLocaleString("en-IN")} over what you agreed`
            : `₹${breakdown.remainingPerPersonInr.toLocaleString("en-IN")} still spare`}
        </p>
      )}

      {breakdown.lines.length > 0 && (
        <div
          role="img"
          aria-label={breakdown.lines
            .map((l) => `${l.label} ₹${l.perPersonInr}`)
            .join(", ")}
          className="mt-5 flex h-2.5 overflow-hidden rounded-full"
        >
          {breakdown.lines.map((line) => (
            <span
              key={line.category}
              className={LOOK[line.category].bar}
              style={{ width: `${(line.perPersonInr / total) * 100}%` }}
            />
          ))}
        </div>
      )}

      <ul className="mt-4 flex flex-col divide-y divide-line">
        {breakdown.lines.map((line) => {
          const { Icon, bar } = LOOK[line.category];
          return (
            <li key={line.category} className="flex items-center gap-3 py-2.5">
              <span className={`size-2.5 shrink-0 rounded-full ${bar}`} aria-hidden="true" />
              <Icon strokeWidth={1.75} className="size-4 shrink-0 text-muted-strong" />
              <span className="flex-1 text-body text-ink">{line.label}</span>
              {line.certainty === "fixed" ? (
                <span className="inline-flex items-center gap-1 text-micro font-semibold text-warn">
                  <Lock strokeWidth={2} className="size-3" />
                  Booked
                </span>
              ) : (
                <span className="text-micro text-muted-strong">estimate</span>
              )}
              <span className="w-20 text-right text-body tabular-nums text-ink">
                ₹{line.perPersonInr.toLocaleString("en-IN")}
              </span>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 text-small text-muted-strong">
        Transport is worked out from real road distances. Everything else uses typical prices for
        the kind of place — no live ticket prices are available, so nothing here is a quote.
      </p>
    </Card>
  );
}
