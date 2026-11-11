/**
 * Seeds one complete trip into the LOCAL SQLite database so the UI can be
 * worked on without spending model quota. Real Manali places with real
 * coordinates; costs and verification deliberately mixed so the honesty
 * states (unknown price, unverified, partial) are all visible.
 *
 *   ROAMLY_DATA_DIR=./data npx tsx scripts/seed-fixture.mts
 */
/**
 * Targets local SQLite by default. Pass --remote to seed the Postgres database
 * in DATABASE_URL instead, which is how the deployed site gets a trip to show
 * without spending model quota.
 */
const REMOTE = process.argv.includes("--remote");

if (REMOTE) {
  const fs = await import("node:fs");
  for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
  if (!process.env.DATABASE_URL) {
    console.error("--remote needs DATABASE_URL in .env.local");
    process.exit(2);
  }
} else {
  process.env.DATABASE_URL = "";
  process.env.POSTGRES_URL = "";
  process.env.SUPABASE_DB_URL = "";
}

const { store, uid, now } = await import("../src/lib/store");
const { validateItinerary } = await import("../src/lib/validate");
import type { ItineraryDraft, Preference } from "../src/lib/schemas";

const s = store();
const tripId = "trip_fixture01";

await s.query("DELETE FROM trips WHERE id = ?", [tripId]);
await s.query(
  `INSERT INTO trips (id, destination, raw_description, start_date, duration_days, group_size,
     budget_total, currency, travel_pace, clarifications_json, status, created_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
  [
    tripId, "Manali",
    "4 of us going to manali for 4 days in march, budget around 40000 total for everyone",
    null, 4, 4, 40000, "INR", null,
    JSON.stringify(["Exact start date in March", "Preferred travel pace"]),
    "planning", now(),
  ],
);

const members = [
  { name: "Priya", text: "i really want to do some trekking but nothing too hard, my knee is still recovering from an injury so no steep climbs. also love trying local food",
    pref: { interests: ["trekking", "local food"], dislikes: ["steep climbs"], travel_pace: null,
      budget_limit: null, hard_constraints: ["no steep climbs due to knee injury"],
      soft_preferences: ["easy trekking", "local food"], clarification_required: false, clarification_questions: [] } },
  { name: "Arjun", text: "honestly im here for the adventure sports. paragliding, skiing, rafting, all of it. not interested in temples and sightseeing tbh",
    pref: { interests: ["adventure sports", "paragliding", "skiing", "rafting"], dislikes: ["temples", "sightseeing"],
      travel_pace: null, budget_limit: null, hard_constraints: [],
      soft_preferences: ["adventure sports"], clarification_required: false, clarification_questions: [] } },
  { name: "Meera", text: "i'd rather not wake up too early. want to see the old monasteries and temples, do some shopping in the market, nice cafes. definitely no extreme sports",
    pref: { interests: ["monasteries", "temples", "shopping", "cafes"], dislikes: ["early starts"],
      travel_pace: "relaxed", budget_limit: null, hard_constraints: ["no extreme sports"],
      soft_preferences: ["avoid early mornings"], clarification_required: false, clarification_questions: [] } },
  { name: "Rohan", text: "i just want to chill honestly. nice views, good food, maybe a spa. im fine with whatever as long as we're not running around all day",
    pref: { interests: ["views", "food", "spa"], dislikes: [], travel_pace: "relaxed",
      budget_limit: null, hard_constraints: [], soft_preferences: ["scenic views", "wellness"],
      clarification_required: false, clarification_questions: [] } },
];

const memberIds: Record<string, string> = {};
for (const m of members) {
  const mid = uid("member");
  memberIds[m.name] = mid;
  await s.query("INSERT INTO trip_members (id, trip_id, name, role, created_at) VALUES (?,?,?,?,?)",
    [mid, tripId, m.name, "member", now()]);
  await s.query(
    `INSERT INTO preferences (id, trip_id, member_id, raw_text, extracted_json, confirmed, is_private, created_at)
     VALUES (?,?,?,?,?,?,?,?)`,
    [uid("pref"), tripId, mid, m.text, JSON.stringify({ ...m.pref, member_id: mid }), 0, 0, now()]);
}

// Real coordinates. Mixed verification and pricing on purpose.
const places = [
  { n: "Hadimba Devi Temple", c: "culture", d: "A 16th-century cedar-wood temple set in a quiet deodar forest just outside town. Flat, short walk from the road.", lat: 32.2432, lon: 77.1795, dur: 75, min: 0, max: 0, v: "verified", unk: [], src: [{ t: "Himachal Tourism — Hadimba Temple", u: "https://himachaltourism.gov.in" }] },
  { n: "Solang Valley paragliding", c: "adventure", d: "Tandem flights over the valley, run by operators at the meadow. Weather dependent.", lat: 32.3167, lon: 77.1578, dur: 180, min: 1600, max: 3500, v: "partial", unk: ["operating_hours"], src: [{ t: "Solang Valley activity listings", u: "https://www.himachaltourism.gov.in" }] },
  { n: "Old Manali cafés", c: "food", d: "Cluster of small cafés along the lane above the river. Easy afternoon, lots of seating.", lat: 32.2570, lon: 77.1780, dur: 120, min: null, max: null, v: "unverified", unk: ["price", "operating_hours", "coordinates_precision"], src: [] },
  { n: "Vashisht hot springs", c: "relaxation", d: "Natural sulphur springs with separate bathing areas, next to the Vashisht temple complex.", lat: 32.2662, lon: 77.1880, dur: 90, min: null, max: null, v: "unverified", unk: ["price", "operating_hours"], src: [] },
  { n: "Jogini Waterfall trek", c: "adventure", d: "A steep uphill climb over rocky ground from Vashisht to the falls. Roughly two hours up.", lat: 32.2740, lon: 77.1930, dur: 210, min: 0, max: 0, v: "partial", unk: ["difficulty_grading"], src: [{ t: "Trek route notes", u: "https://example-trek-notes.org" }] },
  { n: "Mall Road", c: "food", d: "The main shopping street: woollens, local produce, bakeries and sit-down restaurants.", lat: 32.2432, lon: 77.1892, dur: 120, min: null, max: null, v: "unverified", unk: ["price"], src: [] },
  { n: "Naggar Castle", c: "culture", d: "A 15th-century stone-and-timber castle on the valley side, with wide views back over the Beas.", lat: 32.1150, lon: 77.1700, dur: 100, min: 150, max: 250, v: "verified", unk: [], src: [{ t: "Naggar Castle visitor information", u: "https://himachaltourism.gov.in" }] },
  { n: "Beas river rafting", c: "adventure", d: "Grade II–III stretch below Kullu. Operators run fixed sections with guides and gear.", lat: 32.0500, lon: 77.1100, dur: 150, min: 800, max: 1500, v: "partial", unk: ["seasonal_availability"], src: [{ t: "Rafting operator listings", u: "https://example-rafting.in" }] },
];

const placeIds: Record<string, string> = {};
for (const p of places) {
  const pid = uid("place");
  placeIds[p.n] = pid;
  const matches: string[] = [];
  if (/culture/.test(p.c)) matches.push(memberIds.Meera);
  if (/adventure/.test(p.c)) matches.push(memberIds.Arjun);
  if (/food|relaxation/.test(p.c)) matches.push(memberIds.Rohan, memberIds.Priya);
  await s.query(
    `INSERT INTO places (id, trip_id, name, destination, category, description, latitude, longitude,
       estimated_duration_minutes, cost_min, cost_max, currency, verification_status,
       unknown_fields_json, matches_json, shortlisted, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [pid, tripId, p.n, "Manali", p.c, p.d, p.lat, p.lon, p.dur, p.min, p.max, "INR", p.v,
     JSON.stringify(p.unk), JSON.stringify([...new Set(matches)]), 1, now()],
  );
  for (const sc of p.src) {
    await s.query(
      "INSERT INTO research_evidence (id, place_id, url, title, snippet, retrieved_at) VALUES (?,?,?,?,?,?)",
      [uid("ev"), pid, sc.u, sc.t, null, now()]);
  }
}

const P = (n: string) => placeIds[n];
const draft: ItineraryDraft = {
  days: [
    { day: 1, theme: "Settling in", stops: [
      { place_id: P("Hadimba Devi Temple"), place_name: "Hadimba Devi Temple", start_time: "10:00", end_time: "11:15", why: "Flat ground and a short walk, so Priya's knee is not an issue on day one.", serves_members: [memberIds.Meera, memberIds.Priya], optional: false },
      { place_id: P("Old Manali cafés"), place_name: "Old Manali cafés", start_time: "12:00", end_time: "14:00", why: "Unhurried lunch where everyone can sit as long as they like.", serves_members: [memberIds.Rohan, memberIds.Priya], optional: false },
      { place_id: P("Mall Road"), place_name: "Mall Road", start_time: "15:30", end_time: "17:30", why: "Shopping Meera asked for, with no early start required.", serves_members: [memberIds.Meera], optional: false },
    ]},
    { day: 2, theme: "The split day", stops: [
      { place_id: P("Solang Valley paragliding"), place_name: "Solang Valley paragliding", start_time: "09:30", end_time: "12:30", why: "Arjun's main reason for coming. Optional, because Meera ruled out extreme sports.", serves_members: [memberIds.Arjun], optional: true },
      { place_id: P("Vashisht hot springs"), place_name: "Vashisht hot springs", start_time: "14:00", end_time: "15:30", why: "Where the rest of the group goes while Arjun flies.", serves_members: [memberIds.Rohan, memberIds.Meera, memberIds.Priya], optional: false },
    ]},
    { day: 3, theme: "Down the valley", stops: [
      { place_id: P("Naggar Castle"), place_name: "Naggar Castle", start_time: "10:30", end_time: "12:10", why: "Views for Rohan and heritage for Meera in one stop.", serves_members: [memberIds.Meera, memberIds.Rohan], optional: false },
      { place_id: P("Beas river rafting"), place_name: "Beas river rafting", start_time: "14:30", end_time: "17:00", why: "Second adventure slot for Arjun, again optional.", serves_members: [memberIds.Arjun], optional: true },
    ]},
    { day: 4, theme: "Last morning", stops: [
      { place_id: P("Jogini Waterfall trek"), place_name: "Jogini Waterfall trek", start_time: "09:00", end_time: "12:30", why: "The one proper trek. Optional because the climb is steep.", serves_members: [memberIds.Arjun, memberIds.Priya], optional: true },
    ]},
  ],
  tradeoffs: [
    "Arjun's adventure days run separately from the group, so you are apart for two afternoons.",
    "Priya skips the Jogini climb, which was the trek she most wanted.",
  ],
  infeasible: false,
  infeasible_reason: null,
};

const placeRows = await s.query<any>("SELECT * FROM places WHERE trip_id = ?", [tripId]);
const prefRows = await s.query<any>(
  `SELECT p.member_id, p.extracted_json, m.name FROM preferences p
   JOIN trip_members m ON m.id = p.member_id WHERE p.trip_id = ?`, [tripId]);

const { itinerary, validation } = validateItinerary(draft, placeRows, {
  budget_total: 40000, group_size: 4,
  preferences: prefRows.map((r) => ({
    member_id: r.member_id, member_name: r.name,
    pref: JSON.parse(r.extracted_json) as Preference,
  })),
});

await s.query(
  `INSERT INTO itinerary_versions (id, trip_id, version, itinerary_json, validation_json, reconciliation_json, summary, created_at)
   VALUES (?,?,?,?,?,?,?,?)`,
  [uid("ver"), tripId, 1,
   JSON.stringify({ draft, validated: itinerary }),
   JSON.stringify(validation),
   JSON.stringify({
     conflicts: [
       { topic: "Adventure sports against a hard no", members_for: [memberIds.Arjun], members_against: [memberIds.Meera], severity: "high",
         proposed_compromise: "Arjun does paragliding and rafting as optional solo slots while the others take the springs and the market.",
         rationale: "Meera ruled extreme sports out entirely, so these cannot be group stops." },
       { topic: "Trekking against a knee injury", members_for: [memberIds.Priya], members_against: [], severity: "medium",
         proposed_compromise: "Keep group walks flat and leave the one steep trek optional.",
         rationale: "Priya wants to trek but cannot take steep climbs." },
     ],
     shared_interests: ["local food", "scenic views"],
     optional_individual_activities: [], unmet_hard_constraints: [],
   }),
   "Seeded fixture for interface work.", now()],
);

console.log(`seeded ${tripId} into ${REMOTE ? "Postgres (remote)" : "local SQLite"}`);
console.log(`  validation : ${validation.validation_status}`);
console.log(`  issues     : ${validation.issues.length}`);
console.log(`  unpriced   : ${validation.unpriced_item_count}`);
console.log(`  open at    : /trips/${tripId}`);
await s.close();
