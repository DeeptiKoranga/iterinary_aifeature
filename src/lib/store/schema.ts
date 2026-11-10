import type { StoreKind } from "./types";

/**
 * One schema, two dialects. The entities are PART J of the spec.
 *
 * Booleans are stored as integers in both dialects so a single set of queries
 * works everywhere; Postgres accepts `integer` happily, and it avoids casting
 * in the repo layer.
 */
export function schemaFor(kind: StoreKind): string {
  const pg = kind === "postgres";
  const REAL = pg ? "double precision" : "REAL";
  const INT = pg ? "integer" : "INTEGER";
  const TXT = pg ? "text" : "TEXT";

  return [
    `CREATE TABLE IF NOT EXISTS trips (
      id ${TXT} PRIMARY KEY,
      destination ${TXT} NOT NULL,
      raw_description ${TXT},
      start_date ${TXT},
      duration_days ${INT},
      group_size ${INT},
      budget_total ${REAL},
      currency ${TXT} NOT NULL DEFAULT 'INR',
      travel_pace ${TXT},
      clarifications_json ${TXT} NOT NULL DEFAULT '[]',
      status ${TXT} NOT NULL DEFAULT 'setup',
      created_at ${TXT} NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS trip_members (
      id ${TXT} PRIMARY KEY,
      trip_id ${TXT} NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      name ${TXT} NOT NULL,
      role ${TXT} NOT NULL DEFAULT 'member',
      created_at ${TXT} NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS preferences (
      id ${TXT} PRIMARY KEY,
      trip_id ${TXT} NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      member_id ${TXT} NOT NULL REFERENCES trip_members(id) ON DELETE CASCADE,
      raw_text ${TXT} NOT NULL,
      extracted_json ${TXT} NOT NULL,
      confirmed ${INT} NOT NULL DEFAULT 0,
      is_private ${INT} NOT NULL DEFAULT 0,
      created_at ${TXT} NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS places (
      id ${TXT} PRIMARY KEY,
      trip_id ${TXT} NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      name ${TXT} NOT NULL,
      destination ${TXT} NOT NULL,
      category ${TXT},
      description ${TXT},
      latitude ${REAL},
      longitude ${REAL},
      estimated_duration_minutes ${INT},
      cost_min ${REAL},
      cost_max ${REAL},
      currency ${TXT} NOT NULL DEFAULT 'INR',
      verification_status ${TXT} NOT NULL DEFAULT 'unverified',
      unknown_fields_json ${TXT} NOT NULL DEFAULT '[]',
      matches_json ${TXT} NOT NULL DEFAULT '[]',
      shortlisted ${INT} NOT NULL DEFAULT 0,
      created_at ${TXT} NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS research_evidence (
      id ${TXT} PRIMARY KEY,
      place_id ${TXT} NOT NULL REFERENCES places(id) ON DELETE CASCADE,
      url ${TXT},
      title ${TXT},
      snippet ${TXT},
      retrieved_at ${TXT} NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS itinerary_versions (
      id ${TXT} PRIMARY KEY,
      trip_id ${TXT} NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      version ${INT} NOT NULL,
      itinerary_json ${TXT} NOT NULL,
      validation_json ${TXT} NOT NULL,
      reconciliation_json ${TXT},
      summary ${TXT},
      created_at ${TXT} NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS change_requests (
      id ${TXT} PRIMARY KEY,
      trip_id ${TXT} NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      from_version ${INT} NOT NULL,
      instruction ${TXT} NOT NULL,
      proposed_json ${TXT} NOT NULL,
      validation_json ${TXT} NOT NULL,
      diff_json ${TXT} NOT NULL,
      status ${TXT} NOT NULL DEFAULT 'pending',
      created_at ${TXT} NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS ai_runs (
      id ${TXT} PRIMARY KEY,
      trip_id ${TXT},
      step ${TXT} NOT NULL,
      model ${TXT} NOT NULL,
      input_tokens ${INT},
      output_tokens ${INT},
      latency_ms ${INT},
      ok ${INT} NOT NULL,
      error ${TXT},
      created_at ${TXT} NOT NULL
    )`,

    `CREATE INDEX IF NOT EXISTS idx_members_trip ON trip_members(trip_id)`,
    `CREATE INDEX IF NOT EXISTS idx_prefs_trip ON preferences(trip_id)`,
    `CREATE INDEX IF NOT EXISTS idx_places_trip ON places(trip_id)`,
    `CREATE INDEX IF NOT EXISTS idx_versions_trip ON itinerary_versions(trip_id)`,
    `CREATE INDEX IF NOT EXISTS idx_runs_trip ON ai_runs(trip_id)`,
  ].join(";\n\n");
}

/**
 * `?` placeholders are the lingua franca of the repo layer; Postgres wants
 * $1, $2, ... Question marks inside string literals are left alone.
 */
export function toDialect(sql: string, kind: StoreKind): string {
  if (kind !== "postgres") return sql;
  let n = 0;
  let out = "";
  let inString = false;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (c === "'") {
      inString = !inString;
      out += c;
    } else if (c === "?" && !inString) {
      out += "$" + ++n;
    } else {
      out += c;
    }
  }
  return out;
}
