import { store, uid, now } from "./store";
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

export async function getTrip(id: string): Promise<TripRow | undefined> {
  const rows = await store().query<TripRow>("SELECT * FROM trips WHERE id = ?", [id]);
  return rows[0];
}

export async function getMembers(tripId: string): Promise<MemberRow[]> {
  return store().query<MemberRow>(
    "SELECT * FROM trip_members WHERE trip_id = ? ORDER BY created_at",
    [tripId],
  );
}

export async function getPreferences(tripId: string): Promise<
  {
    id: string;
    member_id: string;
    member_name: string;
    raw_text: string;
    pref: Preference;
    is_private: number;
  }[]
> {
  const rows = await store().query<{
    id: string;
    member_id: string;
    raw_text: string;
    extracted_json: string;
    is_private: number;
    member_name: string;
  }>(
    `SELECT p.id, p.member_id, p.raw_text, p.extracted_json, p.is_private, m.name AS member_name
     FROM preferences p JOIN trip_members m ON m.id = p.member_id
     WHERE p.trip_id = ? ORDER BY p.created_at`,
    [tripId],
  );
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

export async function getPlaces(tripId: string, onlyShortlisted = false): Promise<PlaceRow[]> {
  const sql = onlyShortlisted
    ? "SELECT * FROM places WHERE trip_id = ? AND shortlisted = 1 ORDER BY created_at"
    : "SELECT * FROM places WHERE trip_id = ? ORDER BY created_at";
  return store().query<PlaceRow>(sql, [tripId]);
}

export async function getSources(
  placeIds: string[],
): Promise<Record<string, { url: string | null; title: string | null }[]>> {
  if (placeIds.length === 0) return {};
  const q = placeIds.map(() => "?").join(",");
  const rows = await store().query<{ place_id: string; url: string | null; title: string | null }>(
    `SELECT place_id, url, title FROM research_evidence WHERE place_id IN (${q})`,
    placeIds,
  );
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

export async function getLatestVersion(tripId: string): Promise<VersionRow | undefined> {
  const rows = await store().query<VersionRow>(
    "SELECT * FROM itinerary_versions WHERE trip_id = ? ORDER BY version DESC LIMIT 1",
    [tripId],
  );
  return rows[0];
}

export async function getVersions(tripId: string): Promise<VersionRow[]> {
  return store().query<VersionRow>(
    "SELECT * FROM itinerary_versions WHERE trip_id = ? ORDER BY version DESC",
    [tripId],
  );
}

export async function saveVersion(args: {
  tripId: string;
  draft: ItineraryDraft;
  validated: ValidatedItinerary;
  validation: ValidationResult;
  reconciliation: Reconciliation | null;
  summary: string;
}): Promise<VersionRow> {
  const prev = await getLatestVersion(args.tripId);
  const row: VersionRow = {
    id: uid("ver"),
    trip_id: args.tripId,
    version: (prev?.version ?? 0) + 1,
    itinerary_json: JSON.stringify({ draft: args.draft, validated: args.validated }),
    validation_json: JSON.stringify(args.validation),
    reconciliation_json: args.reconciliation ? JSON.stringify(args.reconciliation) : null,
    summary: args.summary,
    created_at: now(),
  };
  await store().query(
    `INSERT INTO itinerary_versions
       (id, trip_id, version, itinerary_json, validation_json, reconciliation_json, summary, created_at)
     VALUES (?,?,?,?,?,?,?,?)`,
    [
      row.id,
      row.trip_id,
      row.version,
      row.itinerary_json,
      row.validation_json,
      row.reconciliation_json,
      row.summary,
      row.created_at,
    ],
  );
  return row;
}

/** Per-million-token list prices, USD. Gemini's free tier bills nothing, but
 *  the tokens are still counted so the cost story survives a provider switch. */
const RATES: Record<string, { in: number; out: number }> = {
  gemini: { in: 0, out: 0 },
  anthropic: { in: 4, out: 20 },
};

export async function aiRunStats(tripId: string) {
  const rows = await store().query<{
    calls: number;
    input_tokens: number;
    output_tokens: number;
    latency_ms: number;
    failures: number;
  }>(
    `SELECT COUNT(*) AS calls,
            SUM(COALESCE(input_tokens,0)) AS input_tokens,
            SUM(COALESCE(output_tokens,0)) AS output_tokens,
            SUM(COALESCE(latency_ms,0)) AS latency_ms,
            SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures
     FROM ai_runs WHERE trip_id = ?`,
    [tripId],
  );
  // Postgres returns bigint aggregates as strings; normalise both dialects.
  const r = rows[0] ?? { calls: 0, input_tokens: 0, output_tokens: 0, latency_ms: 0, failures: 0 };
  const n = (v: unknown) => Number(v ?? 0);
  const inTok = n(r.input_tokens);
  const outTok = n(r.output_tokens);
  const rate = RATES[PROVIDER_NAME] ?? RATES.anthropic;
  const cost = (inTok / 1e6) * rate.in + (outTok / 1e6) * rate.out;
  return {
    calls: n(r.calls),
    input_tokens: inTok,
    output_tokens: outTok,
    latency_ms: n(r.latency_ms),
    failures: n(r.failures),
    estimated_cost_usd: Number(cost.toFixed(4)),
    provider: PROVIDER_NAME,
    model: MODEL,
  };
}
