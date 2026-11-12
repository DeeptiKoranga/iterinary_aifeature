/** Scheduling inputs the host supplies, and the shape the optimizer consumes. */

export type Transport = "cab" | "walk_taxi" | "public";

export interface Accommodation {
  name: string;
  lat: number;
  lon: number;
}

export interface Logistics {
  /** YYYY-MM-DD */
  arrivalDate: string;
  /** HH:MM, 24-hour */
  arrivalTime: string;
  departureDate: string;
  departureTime: string;
  accommodation: Accommodation | null;
  transport: Transport;
  budgetPerPersonInr: number;
}

export interface FixedBooking {
  id: string;
  name: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM */
  startTime: string;
  durationMin: number;
  participants: string[];
}

/** Typical costs and durations by category, used when no real figure exists.
 *  These are labelled as estimates everywhere they surface — see the cost
 *  panel — because no free API gives reliable Indian ticket pricing. */
export const CATEGORY_DEFAULTS: Record<
  string,
  { durationMin: number; estCostInr: number }
> = {
  place: { durationMin: 90, estCostInr: 200 },
  activity: { durationMin: 150, estCostInr: 800 },
  cafe: { durationMin: 60, estCostInr: 400 },
};

export const TRANSPORT_RATE_INR_PER_KM: Record<Transport, number> = {
  cab: 22,
  walk_taxi: 12,
  public: 4,
};

/** Average speed used only when a real routing matrix is unavailable. */
export const FALLBACK_KMH: Record<Transport, number> = {
  cab: 26,
  walk_taxi: 18,
  public: 16,
};
