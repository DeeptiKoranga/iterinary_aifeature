/**
 * Verifies the deterministic half of the system with no model calls:
 * clock arithmetic, travel feasibility, cost totals, budget and hard
 * constraints. Run: npx tsx scripts/check-validator.ts
 */
import { validateItinerary, sanitiseTripDates, type PlaceRecord } from "../src/lib/validate";
import { estimateTravelMinutes } from "../src/lib/geo";
import type { ItineraryDraft, Preference } from "../src/lib/schemas";

let pass = 0, fail = 0;
function check(name: string, cond: boolean, detail = "") {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.log(`  FAIL ${name} ${detail}`); }
}

// Two real Manali landmarks, ~12 km apart.
const places: PlaceRecord[] = [
  { id: "p1", name: "Hadimba Temple", latitude: 32.2432, longitude: 77.1795,
    cost_min: 0, cost_max: 0, estimated_duration_minutes: 60, verification_status: "verified" },
  { id: "p2", name: "Solang Valley", latitude: 32.3167, longitude: 77.1578,
    cost_min: 1500, cost_max: 2500, estimated_duration_minutes: 240, verification_status: "partial" },
  { id: "p3", name: "Old Manali Cafes", latitude: 32.2550, longitude: 77.1800,
    cost_min: null, cost_max: null, estimated_duration_minutes: 90, verification_status: "unverified" },
];

const pref = (over: Partial<Preference>): Preference => ({
  member_id: "m1", interests: [], dislikes: [], travel_pace: null, budget_limit: null,
  hard_constraints: [], soft_preferences: [], clarification_required: false,
  clarification_questions: [], ...over,
});

const members = [
  { member_id: "m1", member_name: "Priya", pref: pref({ member_id: "m1", interests: ["temples"] }) },
  { member_id: "m2", member_name: "Arjun", pref: pref({ member_id: "m2", interests: ["adventure"] }) },
];

console.log("\ngeo");
const t = estimateTravelMinutes({ lat: 32.2432, lon: 77.1795 }, { lat: 32.3167, lon: 77.1578 });
check("travel estimate is a plausible number of minutes", t !== null && t >= 15 && t <= 45, `got ${t}`);
check("travel with an unknown coordinate is null", estimateTravelMinutes(null, { lat: 1, lon: 1 }) === null);

console.log("\nfeasible plan");
const good: ItineraryDraft = {
  days: [{ day: 1, theme: "Ease in", stops: [
    { place_id: "p1", place_name: "Hadimba Temple", start_time: "09:00", end_time: "10:00",
      why: "Quiet start", serves_members: ["m1"], optional: false },
    { place_id: "p2", place_name: "Solang Valley", start_time: "11:00", end_time: "15:00",
      why: "Adventure block", serves_members: ["m2"], optional: false },
  ]}],
  tradeoffs: [], infeasible: false, infeasible_reason: null,
};
let r = validateItinerary(good, places, { budget_total: 40000, group_size: 4, preferences: members });
check("no blocking issues", r.validation.issues.filter(i => i.severity === "blocking").length === 0,
  JSON.stringify(r.validation.issues));
check("known cost sums only priced items", r.validation.known_cost_max === 2500, `got ${r.validation.known_cost_max}`);
check("status is needs_verification (a partial source)", r.validation.validation_status === "needs_verification",
  r.validation.validation_status);
check("both members are served", Object.values(r.validation.coverage_by_member).every(v => v > 0));

console.log("\nimpossible travel");
const tight: ItineraryDraft = { ...good, days: [{ day: 1, theme: null, stops: [
  { place_id: "p1", place_name: "Hadimba Temple", start_time: "09:00", end_time: "10:00",
    why: "", serves_members: ["m1"], optional: false },
  { place_id: "p2", place_name: "Solang Valley", start_time: "10:05", end_time: "14:00",
    why: "", serves_members: ["m2"], optional: false },
]}]};
r = validateItinerary(tight, places, { budget_total: 40000, group_size: 4, preferences: members });
check("5 minutes for a 12 km hop is rejected",
  r.validation.issues.some(i => i.code === "travel_impossible"));
check("plan is marked infeasible", r.validation.validation_status === "infeasible");

console.log("\nunpriced items");
const unpriced: ItineraryDraft = { ...good, days: [{ day: 1, theme: null, stops: [
  { place_id: "p3", place_name: "Old Manali Cafes", start_time: "18:00", end_time: "19:30",
    why: "", serves_members: ["m1", "m2"], optional: false },
]}]};
r = validateItinerary(unpriced, places, { budget_total: 40000, group_size: 4, preferences: members });
check("unpriced item is counted, not zeroed", r.validation.unpriced_item_count === 1);
check("has_unpriced_items is true", r.validation.has_unpriced_items === true);
check("known total stays 0 rather than inventing a price", r.validation.known_cost_max === 0);

console.log("\nbudget");
r = validateItinerary(good, places, { budget_total: 5000, group_size: 4, preferences: members });
check("2500 x 4 over a 5000 budget is caught",
  r.validation.issues.some(i => i.code === "over_budget"));

console.log("\nhard constraints");
const constrained = [
  members[0],
  { member_id: "m2", member_name: "Arjun",
    pref: pref({ member_id: "m2", hard_constraints: ["no adventure sports at Solang"] }) },
];
r = validateItinerary(good, places, { budget_total: 40000, group_size: 4, preferences: constrained });
check("a required stop that breaks a hard constraint is blocking",
  r.validation.issues.some(i => i.code === "hard_constraint"));

console.log("\nhard constraint: negation false-positive (regression)");
// Caught in the first live run: the model justified a flat temple stop as
// "suitable for Priya's knee injury", the matcher saw "injury", and blocked a
// plan that was actually compliant. The matcher must not read `why` prose.
const flatPlan: ItineraryDraft = { ...good, days: [{ day: 1, theme: null, stops: [
  { place_id: "p1", place_name: "Hadimba Temple", start_time: "09:00", end_time: "10:00",
    why: "Explores local heritage on flat grounds suitable for Priya's knee injury.",
    serves_members: ["m1"], optional: false },
]}]};
const kneeConstraint = [
  { member_id: "m1", member_name: "Priya",
    pref: pref({ member_id: "m1", hard_constraints: ["No steep climbs due to knee injury"] }) },
];
r = validateItinerary(flatPlan, places, { budget_total: null, group_size: 4, preferences: kneeConstraint });
check("a compliant stop is NOT blocked by words in its justification",
  !r.validation.issues.some(i => i.code === "hard_constraint"),
  JSON.stringify(r.validation.issues.filter(i => i.code === "hard_constraint")));

// ...but a genuinely offending stop, by its researched description, still blocks.
const steepPlaces: PlaceRecord[] = [
  { id: "p9", name: "Jogini Waterfall Trek", latitude: null, longitude: null,
    cost_min: null, cost_max: null, estimated_duration_minutes: 180,
    verification_status: "unverified",
    category: "trekking", description: "A steep uphill climb over rocky terrain." },
];
const steepPlan: ItineraryDraft = { ...good, days: [{ day: 1, theme: null, stops: [
  { place_id: "p9", place_name: "Jogini Waterfall Trek", start_time: "09:00", end_time: "12:00",
    why: "A lovely morning walk.", serves_members: ["m1"], optional: false },
]}]};
r = validateItinerary(steepPlan, steepPlaces, { budget_total: null, group_size: 4, preferences: kneeConstraint });
check("a genuinely steep required stop IS still blocked",
  r.validation.issues.some(i => i.code === "hard_constraint"),
  JSON.stringify(r.validation.issues));

console.log("\nduplicate stop (regression)");
const dupe: ItineraryDraft = { ...good, days: [
  { day: 1, theme: null, stops: [
    { place_id: "p1", place_name: "Hadimba Temple", start_time: "09:00", end_time: "10:00",
      why: "", serves_members: ["m1"], optional: false }]},
  { day: 2, theme: null, stops: [
    { place_id: "p1", place_name: "Hadimba Temple", start_time: "09:00", end_time: "10:00",
      why: "", serves_members: ["m1"], optional: false }]},
]};
r = validateItinerary(dupe, places, { budget_total: null, group_size: 4, preferences: members });
check("the same place on two days is blocked",
  r.validation.issues.some(i => i.code === "duplicate_stop"), JSON.stringify(r.validation.issues));

console.log("\ninvented trip dates (regression)");
// Production, first live run: "4 days in march" with no date returned
// start_date 2025-03-01 -- invented, and in the past.
const TODAY = new Date("2026-11-10T00:00:00Z");
type TripReq = { start_date: string | null; clarification_required: string[] };
let td: TripReq = sanitiseTripDates<TripReq>(
  { start_date: "2025-03-01", clarification_required: [] }, TODAY);
check("a start date in the past is dropped", td.start_date === null, String(td.start_date));
check("and becomes a clarification instead",
  td.clarification_required.includes("Trip start date"), JSON.stringify(td.clarification_required));

td = sanitiseTripDates({ start_date: "2027-03-01", clarification_required: [] }, TODAY);
check("a genuine future date is kept", td.start_date === "2027-03-01");

td = sanitiseTripDates({ start_date: null, clarification_required: ["x"] }, TODAY);
check("null is left alone", td.start_date === null && td.clarification_required.length === 1);

td = sanitiseTripDates({ start_date: "not a date", clarification_required: [] }, TODAY);
check("unparseable text is dropped too", td.start_date === null);

td = sanitiseTripDates({ start_date: "2026-11-10", clarification_required: [] }, TODAY);
check("today itself is allowed", td.start_date === "2026-11-10");

console.log("\nhallucinated place");
const ghost: ItineraryDraft = { ...good, days: [{ day: 1, theme: null, stops: [
  { place_id: "p_does_not_exist", place_name: "Invented Falls", start_time: "09:00",
    end_time: "10:00", why: "", serves_members: [], optional: false },
]}]};
r = validateItinerary(ghost, places, { budget_total: null, group_size: 4, preferences: members });
check("a stop not in the researched list is rejected",
  r.validation.issues.some(i => i.code === "unknown_place"));

console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail === 0 ? 0 : 1);
