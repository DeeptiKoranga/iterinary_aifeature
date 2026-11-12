import type { Itinerary, ItineraryDay, ScheduledItem } from "../types/itinerary";

/** Cost arithmetic, kept out of the UI so it can be tested.
 *
 *  Every figure here is an estimate built from category defaults and a
 *  per-kilometre rate. A fixed booking is the only thing that is not — it has
 *  a real commitment behind it. The UI labels them differently for that
 *  reason, and nothing invents a ticket price.
 */

export type CostCategory = "travel" | "food" | "activities" | "bookings";

export interface CostLine {
  category: CostCategory;
  label: string;
  perPersonInr: number;
  /** Fixed means committed; estimate means derived. */
  certainty: "fixed" | "estimate";
}

export interface CostBreakdown {
  lines: CostLine[];
  perPersonInr: number;
  groupInr: number;
  /** Null when no budget was set. Negative means over. */
  remainingPerPersonInr: number | null;
}

const CATEGORY_LABEL: Record<CostCategory, string> = {
  travel: "Getting around",
  food: "Food",
  activities: "Things to do",
  bookings: "Already booked",
};

function categoryFor(item: ScheduledItem): CostCategory | null {
  switch (item.kind) {
    case "travel":
      return "travel";
    case "meal":
      return "food";
    case "activity":
      return item.place?.category === "cafe" ? "food" : "activities";
    case "booking":
      return "bookings";
    default:
      return null;
  }
}

export function breakdownFor(
  days: ItineraryDay[],
  groupSize: number,
  budgetPerPersonInr: number | null,
): CostBreakdown {
  const totals = new Map<CostCategory, number>();

  for (const day of days) {
    for (const item of day.items) {
      const category = categoryFor(item);
      if (!category) continue;
      const amount = item.estCostInr ?? 0;
      if (amount <= 0) continue;
      totals.set(category, (totals.get(category) ?? 0) + amount);
    }
  }

  const lines: CostLine[] = [...totals.entries()]
    .map(([category, perPersonInr]) => ({
      category,
      label: CATEGORY_LABEL[category],
      perPersonInr: Math.round(perPersonInr),
      certainty: category === "bookings" ? ("fixed" as const) : ("estimate" as const),
    }))
    .sort((a, b) => b.perPersonInr - a.perPersonInr);

  const perPersonInr = lines.reduce((n, l) => n + l.perPersonInr, 0);

  return {
    lines,
    perPersonInr,
    groupInr: perPersonInr * Math.max(1, groupSize),
    remainingPerPersonInr:
      budgetPerPersonInr === null ? null : budgetPerPersonInr - perPersonInr,
  };
}

/** What changes between two plans, for the before-and-after preview. */
export interface PlanDiff {
  travelMinBefore: number;
  travelMinAfter: number;
  costBefore: number;
  costAfter: number;
  distanceBefore: number;
  distanceAfter: number;
  added: string[];
  removed: string[];
  moved: { name: string; from: string; to: string }[];
}

export function diffPlans(before: Itinerary, after: Itinerary): PlanDiff {
  const placeOf = (it: Itinerary) => {
    const map = new Map<string, { name: string; date: string }>();
    for (const day of it.days) {
      for (const item of day.items) {
        if (item.kind === "activity") map.set(item.id, { name: item.title, date: day.date });
      }
    }
    return map;
  };

  const a = placeOf(before);
  const b = placeOf(after);

  const added = [...b.entries()].filter(([id]) => !a.has(id)).map(([, v]) => v.name);
  const removed = [...a.entries()].filter(([id]) => !b.has(id)).map(([, v]) => v.name);
  const moved = [...b.entries()]
    .filter(([id, v]) => a.has(id) && a.get(id)!.date !== v.date)
    .map(([id, v]) => ({ name: v.name, from: a.get(id)!.date, to: v.date }));

  return {
    travelMinBefore: before.summary.travelMin,
    travelMinAfter: after.summary.travelMin,
    costBefore: before.summary.costPerPersonInr,
    costAfter: after.summary.costPerPersonInr,
    distanceBefore: before.summary.distanceKm,
    distanceAfter: after.summary.distanceKm,
    added,
    removed,
    moved,
  };
}
