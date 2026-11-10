/** Stage 4 of research: deterministic place validation. No model calls. */
import { validatePlaceRecords } from "../src/lib/pipeline";
import { buildResearchQueries, RESEARCH_THEMES } from "../src/lib/tasks";
import type { Activity } from "../src/lib/schemas";

let pass = 0, fail = 0;
const ck = (n: string, c: boolean, d = "") =>
  c ? (pass++, console.log(`  ok   ${n}`)) : (fail++, console.log(`  FAIL ${n} ${d}`));

const base = (o: Partial<Activity>): Activity => ({
  name: "X", destination: "Manali", category: "sightseeing", description: "",
  latitude: null, longitude: null, estimated_duration_minutes: null,
  cost_min: null, cost_max: null, currency: "INR", sources: [],
  verification_status: "unverified", unknown_fields: [], matches_members: [], ...o,
});

console.log("\nresearch queries (template, no LLM)");
const q = buildResearchQueries("Manali", ["monasteries", "paragliding", "spa", "shopping", "astrophotography"]);
ck("includes a general query", q.some((x) => x.includes("things to do in Manali")));
ck("every theme gets a query, so none is starved",
   RESEARCH_THEMES.every((t) => q.some((x) => x.startsWith(t.query))),
   JSON.stringify(q));
ck("an interest no theme covers still gets its own query",
   q.some((x) => x.includes("astrophotography")), JSON.stringify(q));
ck("interest queries are bounded for cost", q.length <= 6, `got ${q.length}`);
ck("queries are unique", new Set(q).size === q.length);

console.log("\ndeduplication");
let r = validatePlaceRecords(
  [base({ name: "Hidimba Devi Temple" }), base({ name: "hidimba devi  temple!" })], "Manali", true);
ck("same place written two ways collapses to one", r.length === 1, `got ${r.length}`);

console.log("\ncoordinate sanity");
r = validatePlaceRecords([base({ name: "A", latitude: 999, longitude: 77 })], "Manali", true);
ck("impossible latitude is nulled, not kept", r[0].latitude === null);
ck("and recorded as unknown", r[0].unknown_fields.includes("coordinates"));

console.log("\ncost range sanity");
r = validatePlaceRecords([base({ name: "B", cost_min: 2000, cost_max: 500 })], "Manali", true);
ck("reversed cost range is corrected", r[0].cost_min === 500 && r[0].cost_max === 2000,
   `${r[0].cost_min}-${r[0].cost_max}`);

console.log("\nhonesty label");
r = validatePlaceRecords(
  [base({ name: "C", verification_status: "verified", sources: [{ url: "u", title: "t", snippet: null }] })],
  "Manali", false);
ck("an ungrounded run forces unverified", r[0].verification_status === "unverified");
ck("and strips the claimed sources", r[0].sources.length === 0);

r = validatePlaceRecords([base({ name: "D", verification_status: "verified", sources: [] })], "Manali", true);
ck("verified with no source is downgraded to partial", r[0].verification_status === "partial");

console.log("\nunknown fields");
r = validatePlaceRecords([base({ name: "E" })], "Manali", true);
ck("price and duration gaps are listed",
   r[0].unknown_fields.includes("price") && r[0].unknown_fields.includes("duration"),
   JSON.stringify(r[0].unknown_fields));

console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
