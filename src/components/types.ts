export type Pref = {
  member_id: string;
  interests: string[];
  dislikes: string[];
  travel_pace: string | null;
  budget_limit: number | null;
  hard_constraints: string[];
  soft_preferences: string[];
  clarification_required: boolean;
  clarification_questions: string[];
};

export type Place = {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  latitude: number | null;
  longitude: number | null;
  estimated_duration_minutes: number | null;
  cost_min: number | null;
  cost_max: number | null;
  verification_status: string;
  unknown_fields: string[];
  matches_members: string[];
  shortlisted: number;
  sources: { url: string | null; title: string | null }[];
};

export type Stop = {
  place_id: string;
  place_name: string;
  start_time: string;
  end_time: string;
  why: string;
  optional: boolean;
  serves_members: string[];
  duration_minutes: number;
  travel_minutes_from_previous: number | null;
  cost_min: number | null;
  cost_max: number | null;
  cost_known: boolean;
  verification_status: string;
};

export type Day = {
  day: number;
  theme: string | null;
  stops: Stop[];
  day_known_cost_min: number;
  day_known_cost_max: number;
};

export type Validation = {
  validation_status: "ok" | "needs_verification" | "infeasible";
  issues: { code: string; severity: "blocking" | "warning"; message: string; day?: number }[];
  known_cost_min: number;
  known_cost_max: number;
  unpriced_item_count: number;
  has_unpriced_items: boolean;
  budget_total: number | null;
  coverage_by_member: Record<string, number>;
  least_served_member: string | null;
  unresolved_constraints: string[];
};

export type Reconciliation = {
  conflicts: {
    topic: string;
    members_for: string[];
    members_against: string[];
    severity: "low" | "medium" | "high";
    proposed_compromise: string;
    rationale: string;
  }[];
  shared_interests: string[];
  optional_individual_activities: { member_id: string; activity: string; reason: string }[];
  unmet_hard_constraints: string[];
};

export type TripState = {
  trip: {
    id: string;
    destination: string;
    duration_days: number | null;
    group_size: number | null;
    budget_total: number | null;
    travel_pace: string | null;
    currency: string;
    clarifications: string[];
  };
  members: { id: string; name: string }[];
  preferences: { member_id: string; member_name: string; raw_text: string; pref: Pref }[];
  places: Place[];
  itinerary: {
    version: number;
    validated: { days: Day[]; tradeoffs: string[] };
    validation: Validation;
    reconciliation: Reconciliation | null;
  } | null;
  version_count: number;
  usage: {
    calls: number;
    input_tokens: number;
    output_tokens: number;
    latency_ms: number;
    failures: number;
    estimated_cost_usd: number;
  };
};
