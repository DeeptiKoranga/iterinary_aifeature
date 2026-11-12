import { Card, Pill } from "../../components/primitives";
import type { CostBreakdown } from "../../optimizer/costs";

interface CostPanelProps {
  breakdown: CostBreakdown;
  groupSize: number;
}

export function CostPanel({ breakdown, groupSize }: CostPanelProps) {
  const over = breakdown.remainingPerPersonInr !== null && breakdown.remainingPerPersonInr < 0;

  return (
    <Card className="p-[var(--spacing-card)]">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="label-eyebrow">What it comes to</h2>
        <p className="text-small text-muted-strong">
          ₹{breakdown.groupInr.toLocaleString("en-IN")} for {groupSize}
        </p>
      </div>

      <p className="mt-2 text-h1 font-bold tabular-nums">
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

      <ul className="mt-5 flex flex-col divide-y divide-line">
        {breakdown.lines.map((line) => (
          <li key={line.category} className="flex items-center justify-between gap-3 py-2.5">
            <span className="flex items-center gap-2">
              <span className="text-body text-ink">{line.label}</span>
              {line.certainty === "fixed" ? (
                <Pill tone="warn">Booked</Pill>
              ) : (
                <span className="text-micro text-muted-strong">estimate</span>
              )}
            </span>
            <span className="text-body tabular-nums text-ink">
              ₹{line.perPersonInr.toLocaleString("en-IN")}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-small text-muted-strong">
        Transport is worked out from real road distances. Everything else uses typical prices
        for the kind of place — no live ticket prices are available, so nothing here is a quote.
      </p>
    </Card>
  );
}
