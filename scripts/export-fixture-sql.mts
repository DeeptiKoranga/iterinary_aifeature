/**
 * Reads the seeded fixture out of local SQLite and writes it as plain SQL.
 *
 * Useful when the database ports are unreachable from this machine -- paste the
 * output into Supabase's SQL editor, which goes over HTTPS.
 *
 *   npx tsx scripts/seed-fixture.mts            # build it locally first
 *   npx tsx scripts/export-fixture-sql.mts      # then export
 */
process.env.DATABASE_URL = "";
process.env.POSTGRES_URL = "";
process.env.SUPABASE_DB_URL = "";

import fs from "node:fs";
const { store } = await import("../src/lib/store");

const TRIP = "trip_fixture01";
const s = store();

const q = (v: unknown): string => {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
};

const TABLES = [
  ["trips", "id = ?"],
  ["trip_members", "trip_id = ?"],
  ["preferences", "trip_id = ?"],
  ["places", "trip_id = ?"],
  ["itinerary_versions", "trip_id = ?"],
] as const;

const out: string[] = [
  "-- Roamly demo trip. Paste into Supabase -> SQL Editor -> Run.",
  "-- Safe to re-run: it deletes the same trip first.",
  "-- This is a fixture, not a real AI run: the research text and prices were",
  "-- written by hand so every honesty state is visible.",
  "",
  "BEGIN;",
  `DELETE FROM trips WHERE id = ${q(TRIP)};`,
  "",
];

for (const [table, where] of TABLES) {
  const rows = await s.query<Record<string, unknown>>(
    `SELECT * FROM ${table} WHERE ${where}`,
    [TRIP],
  );
  if (rows.length === 0) continue;
  out.push(`-- ${table} (${rows.length})`);
  for (const r of rows) {
    const cols = Object.keys(r);
    out.push(
      `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map((c) => q(r[c])).join(", ")});`,
    );
  }
  out.push("");
}

// research_evidence hangs off places, so it needs its own lookup.
const placeIds = (
  await s.query<{ id: string }>("SELECT id FROM places WHERE trip_id = ?", [TRIP])
).map((p) => p.id);
if (placeIds.length) {
  const ev = await s.query<Record<string, unknown>>(
    `SELECT * FROM research_evidence WHERE place_id IN (${placeIds.map(() => "?").join(",")})`,
    placeIds,
  );
  if (ev.length) {
    out.push(`-- research_evidence (${ev.length})`);
    for (const r of ev) {
      const cols = Object.keys(r);
      out.push(
        `INSERT INTO research_evidence (${cols.join(", ")}) VALUES (${cols
          .map((c) => q(r[c]))
          .join(", ")});`,
      );
    }
    out.push("");
  }
}

out.push("COMMIT;");

const path = "docs/demo-trip.sql";
fs.mkdirSync("docs", { recursive: true });
fs.writeFileSync(path, out.join("\n") + "\n");
console.log(`wrote ${path} (${out.length} lines)`);
console.log(`open afterwards at /trips/${TRIP}`);
await s.close();
