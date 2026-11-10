/**
 * Exercises the storage seam end to end against SQLite: schema creation,
 * placeholder handling, transactions and rollback. No model calls, no network.
 *
 * With DATABASE_URL set it runs the identical assertions against Postgres, so
 * the same suite proves both adapters.
 */
import { store, storeKind, uid, now } from "../src/lib/store";
import { toDialect } from "../src/lib/store/schema";

let pass = 0, fail = 0;
const ck = (n: string, c: boolean, d = "") =>
  c ? (pass++, console.log(`  ok   ${n}`)) : (fail++, console.log(`  FAIL ${n} ${d}`));

const s = store();
console.log(`\nbackend: ${storeKind()}`);

console.log("\nplaceholder translation");
ck("sqlite keeps question marks",
   toDialect("SELECT * FROM t WHERE a = ? AND b = ?", "sqlite") ===
   "SELECT * FROM t WHERE a = ? AND b = ?");
ck("postgres numbers them",
   toDialect("SELECT * FROM t WHERE a = ? AND b = ?", "postgres") ===
   "SELECT * FROM t WHERE a = $1 AND b = $2");
ck("a question mark inside a string literal is left alone",
   toDialect("SELECT ? , 'why?' FROM t", "postgres") === "SELECT $1 , 'why?' FROM t",
   toDialect("SELECT ? , 'why?' FROM t", "postgres"));

console.log("\nwrite and read back");
const tripId = uid("trip");
await s.query(
  `INSERT INTO trips (id, destination, raw_description, duration_days, group_size,
     budget_total, currency, clarifications_json, status, created_at)
   VALUES (?,?,?,?,?,?,?,?,?,?)`,
  [tripId, "Manali", "test trip", 4, 4, 40000, "INR", "[]", "setup", now()],
);
const rows = await s.query<{ id: string; destination: string; budget_total: number }>(
  "SELECT * FROM trips WHERE id = ?", [tripId]);
ck("row comes back", rows.length === 1);
ck("text round-trips", rows[0]?.destination === "Manali");
ck("number round-trips", Number(rows[0]?.budget_total) === 40000, String(rows[0]?.budget_total));

console.log("\nnulls stay null");
const t2 = uid("trip");
await s.query(
  `INSERT INTO trips (id, destination, start_date, duration_days, budget_total,
     currency, clarifications_json, status, created_at)
   VALUES (?,?,?,?,?,?,?,?,?)`,
  [t2, "Goa", null, null, null, "INR", "[]", "setup", now()],
);
const r2 = await s.query<{ start_date: string | null; budget_total: number | null }>(
  "SELECT * FROM trips WHERE id = ?", [t2]);
ck("null is not coerced to 0 or empty string",
   r2[0]?.start_date === null && r2[0]?.budget_total === null,
   JSON.stringify(r2[0]));

console.log("\nforeign keys and joins");
const memberId = uid("member");
await s.query("INSERT INTO trip_members (id, trip_id, name, role, created_at) VALUES (?,?,?,?,?)",
  [memberId, tripId, "Priya", "member", now()]);
await s.query(
  `INSERT INTO preferences (id, trip_id, member_id, raw_text, extracted_json, confirmed, is_private, created_at)
   VALUES (?,?,?,?,?,?,?,?)`,
  [uid("pref"), tripId, memberId, "likes trekking", '{"interests":["trekking"]}', 0, 0, now()]);
const joined = await s.query<{ member_name: string }>(
  `SELECT m.name AS member_name FROM preferences p
   JOIN trip_members m ON m.id = p.member_id WHERE p.trip_id = ?`, [tripId]);
ck("join returns the member", joined[0]?.member_name === "Priya");

console.log("\nIN (...) with a built placeholder list");
const inRows = await s.query<{ id: string }>(
  `SELECT id FROM trips WHERE id IN (?,?)`, [tripId, t2]);
ck("both ids match", inRows.length === 2, String(inRows.length));

console.log("\ntransaction rollback");
const t3 = uid("trip");
let threw = false;
try {
  await s.tx(async (tx) => {
    await tx.query(
      `INSERT INTO trips (id, destination, currency, clarifications_json, status, created_at)
       VALUES (?,?,?,?,?,?)`,
      [t3, "Shimla", "INR", "[]", "setup", now()]);
    throw new Error("deliberate failure");
  });
} catch { threw = true; }
ck("the error propagates", threw);
const after = await s.query("SELECT id FROM trips WHERE id = ?", [t3]);
ck("the failed insert was rolled back", after.length === 0, `found ${after.length} rows`);

console.log("\ntransaction commit");
const t4 = uid("trip");
await s.tx(async (tx) => {
  await tx.query(
    `INSERT INTO trips (id, destination, currency, clarifications_json, status, created_at)
     VALUES (?,?,?,?,?,?)`,
    [t4, "Jaipur", "INR", "[]", "setup", now()]);
});
ck("committed rows persist", (await s.query("SELECT id FROM trips WHERE id = ?", [t4])).length === 1);

console.log("\naggregate shape");
await s.query(
  `INSERT INTO ai_runs (id, trip_id, step, model, input_tokens, output_tokens, latency_ms, ok, created_at)
   VALUES (?,?,?,?,?,?,?,?,?)`,
  [uid("run"), tripId, "extract_trip", "test:model", 100, 50, 1200, 1, now()]);
const agg = await s.query<{ calls: number; input_tokens: number }>(
  `SELECT COUNT(*) AS calls, SUM(COALESCE(input_tokens,0)) AS input_tokens
   FROM ai_runs WHERE trip_id = ?`, [tripId]);
ck("aggregates return a row", agg.length === 1);
ck("counts coerce to numbers in both dialects",
   Number(agg[0]?.calls) === 1 && Number(agg[0]?.input_tokens) === 100,
   JSON.stringify(agg[0]));

// Clean up the rows this suite created.
for (const id of [tripId, t2, t4]) await s.query("DELETE FROM trips WHERE id = ?", [id]);
await s.close();

console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
