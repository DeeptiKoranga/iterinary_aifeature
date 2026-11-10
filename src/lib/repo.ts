import { db, uid, now } from "./db";
import { PROVIDER_NAME, MODEL } from "./llm";
import type { Preference, ItineraryDraft, Reconciliation } from "./schemas";
import type { PlaceRecord, ValidationResult, ValidatedItinerary } from "./validate";

export type TripRow = {
  id: string;
  destination: string;
  raw_description: string | null;
  start_date: string | null;
  duration_days: number | null;
  group_size: number | null;
  budget_total: number | null;
  currency: string;
  travel_pace: string | null;
  clarifications_json: string;
  status: string;
  created_at: string;
};

export type MemberRow = { id: string; trip_id: string; name: string; role: string };

export function getTrip(id: string): TripRow | undefined {
  return db().prepare("SELECT * FROM trips WHERE id = ?").get(id) as TripRow | undefined;
}

export function getMembers(tripId: string): MemberRow[] {
  return db()
    .prepare("SELECT * FROM trip_members WHERE trip_id = ? ORDER BY created_at")
    .all(tripId) as MemberRow[];
}

export function getPreferences(
  tripId: string,
): { id: string; member_id: string; member_name: string; raw_text: string; pref: Preference; is_private: number }[] {
  const rows = db()
    .prepare(
      `SELECT p.id, p.member_id, p.raw_text, p.extracted_json, p.is_private, m.name AS member_name
       FROM preferences p JOIN trip_members m ON m.id = p.member_id
       WHERE p.trip_id = ? ORDER BY p.created_at`,
    )
    .all(tripId) as {
    id: string;
    member_id: string;
    raw_text: string;
    extracted_json: string;
    is_private: number;
    member_name: string;
  }[];
  return rows.map((r) => ({
    id: r.id,
    member_id: r.member_id,
    member_name: r.member_name,
    raw_text: r.raw_text,
    is_private: r.is_private,
    pref: JSON.parse(r.extracted_json) as Preference,
  }));
}

export type PlaceRow = PlaceRecord & {
  trip_id: string;
  category: string | null;
  description: string | null;
  currency: string;
  unknown_fields_json: string;
  matches_json: string;
  shortlisted: number;
};

export function getPlaces(tripId: string, onlyShortlisted = false): PlaceRow[] {
  const sql = onlyShortlisted
    ? "SELECT * FROM places WHERE trip_id = ? AND shortlisted = 1 ORDER BY created_at"
    : "SELECT * FROM places WHERE trip_id = ? ORDER BY created_at";
  return db().prepare(sql).all(tripId) as PlaceRow[];
}

export function getSources(placeIds: string[]): Record<string, { url: string | null; title: string | null }[]> {
  if (placeIds.length === 0) return {};
  const q = placeIds.map(() => "?").join(",");
  const rows = db()
    .prepare(`SELECT place_id, url, title FROM research_evidence WHERE place_id IN (${q})`)
    .all(...placeIds) as { place_id: string; url: string | null; title: string | null }[];
  const out: Record<string, { url: string | null; title: string | null }[]> = {};
  for (const r of rows) (out[r.place_id] ??= []).push({ url: r.url, title: r.title });
  return out;
}

export type VersionRow = {
  id: string;
  trip_id: string;
  version: number;
  itinerary_json: string;
  validation_json: string;
  reconciliation_json: string | null;
  summary: string | null;
  created_at: string;
};

export function getLatestVersion(tripId: string): VersionRow | undefined {
  return db()
    .prepare("SELECT * FROM itinerary_versions WHERE trip_id = ? ORDER BY version DESC LIMIT 1")
    .get(tripId) as VersionRow | undefined;
}

export function getVersions(tripId: string): VersionRow[] {
  return db()
    .prepare("SELECT * FROM itinerary_versions WHERE trip_id = ? ORDER BY version DESC")
    .all(tripId) as VersionRow[];
}

export function saveVersion(args: {
  tripId: string;
  draft: ItineraryDraft;
  validated: ValidatedItinerary;
  validation: ValidationResult;
  reconciliation: Reconciliation | null;
  summary: string;
}): VersionRow {
  const prev = getLatestVersion(args.tripId);
  const version = (prev?.version ?? 0) + 1;
  const row: VersionRow = {
    id: uid("ver"),
    trip_id: args.tripId,
    version,
    itinerary_json: JSON.stringify({ draft: args.draft, validated: args.validated }),
    validation_json: JSON.stringify(args.validation),
    reconciliation_json: args.reconciliation ? JSON.stringify(args.reconciliation) : null,
    summary: args.summary,
    created_at: now(),
  };
  db()
    .prepare(
      `INSERT INTO itinerary_versions (id, trip_id, version, itinerary_json, validation_json, reconciliation_json, summary, created_at)
       VALUES (@id,@trip_id,@version,@itinerary_json,@validation_json,@reconciliation_json,@summary,@created_at)`,
    )
    .run(row);
  return row;
}

export function aiRunStats(tripId: string) {
  const r = db()
    .prepare(
      `SELECT COUNT(*) AS calls,
              SUM(COALESCE(input_tokens,0)) AS input_tokens,
              SUM(COALESCE(output_tokens,0)) AS output_tokens,
              SUM(latency_ms) AS latency_ms,
              SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures
       FROM ai_runs WHERE trip_id = ?`,
    )
    .get(tripId) as {
    calls: number;
    input_tokens: number;
    output_tokens: number;
    latency_ms: number;
    failures: number;
  };
  // Per-million-token list prices, USD. Gemini's free tier bills nothing, but
  // the tokens are still counted so the cost story survives a provider switch.
  const RATES: Record<string, { in: number; out: number }> = {
    "gemini": { in: 0, out: 0 },
    "anthropic": { in: 4, out: 20 },
  };
  const rate = RATES[PROVIDER_NAME] ?? RATES.anthropic;
  const cost = (r.input_tokens / 1e6) * rate.in + (r.output_tokens / 1e6) * rate.out;
  return { ...r, estimated_cost_usd: Number(cost.toFixed(4)), provider: PROVIDER_NAME, model: MODEL };
}
