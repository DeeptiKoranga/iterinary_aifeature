/**
 * M4 evidence: does Geoapify have usable POI density for the destinations
 * JOVI targets? Run with `node --env-file=.env scripts/benchmark-places.mjs`.
 * Prints counts and samples. Never prints the API key.
 */
const KEY = process.env.GEOAPIFY_KEY;
if (!KEY) {
  console.error("GEOAPIFY_KEY not set. Run with: node --env-file=.env scripts/benchmark-places.mjs");
  process.exit(1);
}

const DESTINATIONS = [
  { name: "Mussoorie", lat: 30.4599, lon: 78.0664 },
  { name: "Hyderabad", lat: 17.385, lon: 78.4867 },
  { name: "Goa (Panaji)", lat: 15.4909, lon: 73.8278 },
];

const CATEGORIES = {
  places: "tourism.sights,tourism.attraction",
  activities: "entertainment,leisure.park,national_park,sport.sports_centre,tourism.attraction.artwork",
  cafes: "catering.cafe",
};

const RADIUS_M = 12000;
const LIMIT = 20;

async function query(dest, categories) {
  const url = new URL("https://api.geoapify.com/v2/places");
  url.searchParams.set("categories", categories);
  url.searchParams.set("filter", `circle:${dest.lon},${dest.lat},${RADIUS_M}`);
  url.searchParams.set("bias", `proximity:${dest.lon},${dest.lat}`);
  url.searchParams.set("limit", String(LIMIT));
  url.searchParams.set("apiKey", KEY);

  const res = await fetch(url);
  if (!res.ok) return { error: `HTTP ${res.status}`, features: [] };
  const body = await res.json();
  return { features: body.features ?? [] };
}

function summarise(features) {
  const named = features.filter((f) => f.properties?.name);
  const withHours = named.filter((f) => f.properties?.opening_hours);
  return { total: features.length, named: named.length, withHours: withHours.length, named_list: named };
}

console.log(`Geoapify Places — radius ${RADIUS_M / 1000}km, limit ${LIMIT}\n`);

let totalRequests = 0;
for (const dest of DESTINATIONS) {
  console.log(`── ${dest.name} ─────────────────────────────`);
  for (const [label, categories] of Object.entries(CATEGORIES)) {
    const { features, error } = await query(dest, categories);
    totalRequests += 1;
    if (error) {
      console.log(`  ${label.padEnd(11)} ERROR ${error}`);
      continue;
    }
    const s = summarise(features);
    const samples = s.named_list.slice(0, 4).map((f) => f.properties.name).join(" | ");
    console.log(
      `  ${label.padEnd(11)} ${String(s.named).padStart(2)} named / ${String(s.total).padStart(2)} total` +
        `  · ${String(s.withHours).padStart(2)} hours`,
    );
    if (samples) console.log(`              ${samples}`);
  }
  console.log();
}
console.log(`${totalRequests} requests (~${totalRequests} credits of 3000/day)`);
