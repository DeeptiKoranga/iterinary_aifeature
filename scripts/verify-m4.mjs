/**
 * M4 gate: does the approved three-source pipeline produce usable candidates?
 * Exercises the real proxy handlers in-process. Never prints the API key.
 * Run: node --env-file=.env scripts/verify-m4.mjs
 */
import { handlePlaces, handleResolve } from "../proxy/places.ts";

const DESTS = [
  {
    name: "Mussoorie",
    centre: { lat: 30.4599, lon: 78.0664 },
    // Names the sample WhatsApp chat actually mentions:
    chat: ["Kempty Falls", "Mall Road Mussoorie", "George Everest", "Landour"],
    // Stand-in for what the model will propose at M5:
    proposed: ["Lal Tibba", "Company Garden Mussoorie", "Gun Hill Mussoorie", "Camel's Back Road"],
  },
  {
    name: "Hyderabad",
    centre: { lat: 17.385, lon: 78.4867 },
    chat: [],
    proposed: ["Charminar", "Golconda Fort", "Chowmahalla Palace", "Hussain Sagar", "Salar Jung Museum"],
  },
  {
    name: "Goa",
    centre: { lat: 15.4909, lon: 73.8278 },
    chat: [],
    proposed: ["Basilica of Bom Jesus", "Baga Beach", "Dudhsagar Falls", "Fort Aguada", "Anjuna Beach"],
  },
];

let credits = 0;

for (const d of DESTS) {
  console.log(`── ${d.name} ───────────────────────────────`);

  const cafeRes = await handlePlaces("catering.cafe", d.centre.lat, d.centre.lon, 12000, 20);
  const cafes = (await cafeRes.json()).places ?? [];
  credits += 1;
  console.log(`  cafés (category)   ${String(cafes.length).padStart(2)}  ${cafes.slice(0, 4).map((p) => p.name).join(" | ")}`);

  for (const [label, names] of [["chat", d.chat], ["proposed", d.proposed]]) {
    if (names.length === 0) continue;
    const res = await handleResolve(names, d.centre);
    const body = await res.json();
    credits += names.length;
    const ok = body.places ?? [];
    console.log(`  ${label.padEnd(18)} ${String(ok.length).padStart(2)}/${names.length}  ${ok.map((p) => p.name).join(" | ")}`);
    if (body.rejected?.length) {
      console.log(`     rejected: ${body.rejected.map((r) => `${r.name} (${r.reason})`).join(", ")}`);
    }
  }
  console.log();
}

console.log(`~${credits} credits used of 3000/day`);
