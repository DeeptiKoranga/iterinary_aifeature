/** Re-runs the current validator over the stored itinerary, offline. */
import Database from "better-sqlite3";
import { validateItinerary, type PlaceRecord } from "../src/lib/validate";

const db = new Database("data/roamly.db", { readonly: true });
const trip = db.prepare("SELECT * FROM trips LIMIT 1").get() as any;
const ver = db.prepare("SELECT * FROM itinerary_versions WHERE trip_id=? ORDER BY version DESC LIMIT 1").get(trip.id) as any;
const places = db.prepare("SELECT * FROM places WHERE trip_id=?").all(trip.id) as PlaceRecord[];
const prefs = db.prepare(`SELECT p.member_id, p.extracted_json, m.name FROM preferences p JOIN trip_members m ON m.id=p.member_id WHERE p.trip_id=?`).all(trip.id) as any[];

const { draft } = JSON.parse(ver.itinerary_json);
const { validation } = validateItinerary(draft, places, {
  budget_total: trip.budget_total,
  group_size: trip.group_size,
  preferences: prefs.map((p) => ({ member_id: p.member_id, member_name: p.name, pref: JSON.parse(p.extracted_json) })),
});

console.log(`stored v${ver.version} validation : ${JSON.parse(ver.validation_json).validation_status}`);
console.log(`re-run with current code  : ${validation.validation_status}`);
console.log("issues now:");
for (const i of validation.issues) console.log(`  [${i.severity}] ${i.code}: ${i.message}`);
if (validation.issues.length === 0) console.log("  (none)");
