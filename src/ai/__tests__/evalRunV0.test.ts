/** Eval run v0. Not a quality gate — a recorder.
 *
 *  Every A case goes through the real extraction path (proxy/ai → Make →
 *  Gemini). Every llm B case goes through the real discovery + recommendation
 *  path, geocoder verification included. The deterministic B cases call the
 *  real optimizer, vote and geo modules, because no model touches them.
 *
 *  Output: one JSON file of raw results, consumed by writeV0.py.
 */
import { describe, it, beforeAll } from "vitest";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { loadEnvFile } from "./loadEnv";
import { route } from "../../../proxy/router";
import { parseChat } from "../../whatsapp/parser";
import { extractPreferences } from "../../ai/extraction";
import { recommendPlaces } from "../../ai/recommendation";
import { resolveDestination, discoverPlaces } from "../../places/discover";
import { compactProfile } from "../../state/groupProfile";
import { aiCacheKey } from "../../ai/cache";
import { eligibleParticipants, excludedFor } from "../../optimizer/constraints";
import { voteStrength } from "../../optimizer/score";
import { normalise, isUsablePlace } from "../../places/normalize";
import { handleResolve } from "../../../proxy/places";
import type { ExtractionResult } from "../../types/extraction";
import type { CandidateActivity, OptimizerParticipant } from "../../optimizer/types";
import type { Place } from "../../types/place";
import { A_CASES, B_CASES } from "./evalCases";

loadEnvFile();

const OUT = process.env["EVAL_OUT"] ?? "/tmp/eval-v0.json";
const ENABLED =
  process.env["EVAL_RUN"] === "1" &&
  Boolean(process.env["MAKE_EXTRACT_WEBHOOK_URL"] || process.env["GEMINI_API_KEY"]);

/** The app's client code fetches "/api/...". In Node there is no origin, so
 *  route the relative calls straight into the proxy the dev server mounts.
 *  Absolute URLs (Gemini, Geoapify, Wikimedia) go out as normal. */
const realFetch = globalThis.fetch;
function installProxyFetch(): void {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith("/api")) {
      return route(new Request(`http://local${url}`, typeof input === "string" || input instanceof URL ? init : input));
    }
    return realFetch(input as RequestInfo, init);
  }) as typeof fetch;
}

function chatText(messages: { author: string; text: string }[]): string {
  // Bracketed iOS format, one minute apart, so message indices are stable.
  return messages
    .map((m, i) => `[13/11/26, ${String(10 + Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}:00] ${m.author}: ${m.text}`)
    .join("\n");
}

function profileFor(prefs: { participant: string; interest: string }[]): ExtractionResult {
  return {
    profiles: prefs.map((p) => ({
      participant: p.participant,
      items: [
        {
          category: "interest" as const,
          value: p.interest,
          strength: "soft" as const,
          scope: "person" as const,
          evidence: { messageIndex: 0, quote: p.interest },
          confidence: 1,
        },
      ],
    })),
    groupSignals: { statedMustDos: [] },
    conflicts: [],
    mentionedPlaces: [],
  };
}

interface Row {
  id: string;
  group: string;
  kind: string;
  destination: string;
  input: string;
  golden: string;
  why: string;
  actual: string;
  raw: unknown;
  error?: string;
  ms: number;
}

const rows: Row[] = [];

/** EVAL_ONLY=A10,A14 runs just those cases, for checking one cluster of
 *  failures without paying for all 40 again. */
const ONLY = (process.env["EVAL_ONLY"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const wanted = (id: string) => ONLY.length === 0 || ONLY.includes(id);

function place(name: string, lat: number, lon: number, category: Place["category"]): Place {
  return { id: `${name}-${lat}`, name, lat, lon, category, source: "category" };
}

function activity(name: string, tags: string[], votesIn: string[], votesMaybe: string[], mustDoBy: string[], cost = 500): CandidateActivity {
  return { place: place(name, 30, 78, "activity"), durationMin: 90, estCostInr: cost, tags, votesIn, votesMaybe, mustDoBy };
}

describe.skipIf(!ENABLED)("eval run v0", () => {
  beforeAll(() => {
    installProxyFetch();
  });

  it("records every A case", async () => {
    for (const c of A_CASES) {
      if (!wanted(c.id)) continue;
      const started = Date.now();
      const chat = parseChat(chatText(c.messages));
      try {
        const out = await extractPreferences({ destination: c.destination, chat });
        const base = {
          id: c.id, group: c.group, kind: "llm", destination: c.destination,
          input: c.messages.map((m) => `${m.author}: "${m.text}"`).join(" "),
          golden: c.golden, why: c.why ?? "", ms: Date.now() - started,
        };
        if (!out.ok) {
          rows.push({ ...base, actual: "", raw: null, error: out.reason });
        } else if (out.fromFallback) {
          rows.push({ ...base, actual: "", raw: null, error: "FALLBACK — canned sample returned, not a model answer" });
        } else {
          rows.push({ ...base, actual: summariseExtraction(out.result), raw: out.result });
        }
      } catch (err) {
        rows.push({
          id: c.id, group: c.group, kind: "llm", destination: c.destination,
          input: c.messages.map((m) => `${m.author}: "${m.text}"`).join(" "),
          golden: c.golden, why: c.why ?? "", actual: "", raw: null,
          error: err instanceof Error ? err.message : String(err), ms: Date.now() - started,
        });
      }
      process.stdout.write(`  ${c.id} done\n`);
    }
  }, 900_000);

  it("records every B case", async () => {
    for (const c of B_CASES) {
      if (!wanted(c.id)) continue;
      const started = Date.now();
      const base = {
        id: c.id, group: c.group, kind: c.kind, destination: c.destination,
        input: c.input, golden: c.golden, why: c.why,
      };
      try {
        if (c.kind === "llm" && c.prefs) {
          const dest = await resolveDestination(c.destination);
          const { lat, lon } = dest.destination;
          if (lat === undefined || lon === undefined) {
            rows.push({ ...base, actual: "", raw: dest.destination, error: `destination did not resolve to coordinates (source: ${dest.destination.source})`, ms: Date.now() - started });
            continue;
          }
          const centre = { lat, lon };
          const discovered = await discoverPlaces(centre, [], c.destination);
          const out = await recommendPlaces({
            destination: c.destination,
            centre,
            candidates: discovered.places,
            groupProfile: compactProfile(profileFor(c.prefs)),
            participants: c.prefs.map((p) => p.participant),
          });
          if (!out.ok) {
            rows.push({ ...base, actual: "", raw: { candidates: discovered.places.length }, error: out.reason, ms: Date.now() - started });
          } else {
            rows.push({
              ...base,
              actual: summariseRecommendation(out.result, discovered.places.length),
              raw: { candidateCount: discovered.places.length, rejected: discovered.rejected, result: out.result },
              ms: Date.now() - started,
            });
          }
        } else {
          const probe = await deterministicProbe(c.id);
          rows.push({ ...base, actual: probe.actual, raw: probe.raw, ms: Date.now() - started });
        }
      } catch (err) {
        rows.push({ ...base, actual: "", raw: null, error: err instanceof Error ? err.message : String(err), ms: Date.now() - started });
      }
      process.stdout.write(`  ${c.id} done\n`);
    }

    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, JSON.stringify(rows, null, 2));
    process.stdout.write(`\nwrote ${rows.length} rows to ${OUT}\n`);
  }, 900_000);
});

function summariseExtraction(r: ExtractionResult): string {
  const parts: string[] = [];
  for (const p of r.profiles) {
    for (const i of p.items) {
      const s = i.structured
        ? ` {${Object.entries(i.structured).map(([k, v]) => `${k}=${String(v)}`).join(", ")}}`
        : "";
      parts.push(`${p.participant} → ${i.category}: ${i.value} [${i.strength}/${i.scope}, conf ${i.confidence}]${s} ev#${i.evidence.messageIndex} "${i.evidence.quote}"`);
    }
  }
  if (r.groupSignals.budgetPerPersonInr !== undefined) parts.push(`groupBudgetInr=${r.groupSignals.budgetPerPersonInr}`);
  for (const m of r.groupSignals.statedMustDos) parts.push(`mustDo: ${m.participant} → ${m.value}`);
  for (const c of r.conflicts) parts.push(`conflict: ${c.participants.join("/")} on ${c.topic} (${c.kind})`);
  if (r.mentionedPlaces.length) parts.push(`mentionedPlaces: ${r.mentionedPlaces.join(", ")}`);
  return parts.length ? parts.join("\n") : "(empty — no items extracted)";
}

function summariseRecommendation(r: { recommendations: { place: Place; matchPercent: number; reason: string; bestFor: string[]; flags: { participant: string; constraint: string }[] }[] }, candidateCount: number): string {
  const ranked = r.recommendations.filter((x) => x.matchPercent > 0);
  const unranked = r.recommendations.length - ranked.length;
  const lines = ranked
    .sort((a, b) => b.matchPercent - a.matchPercent)
    .map((x) => `${x.matchPercent}% ${x.place.name} (${x.place.category}/${x.place.source}) bestFor=[${x.bestFor.join(", ")}]${x.flags.length ? ` flags=[${x.flags.map((f) => `${f.participant}: ${f.constraint}`).join("; ")}]` : ""} — ${x.reason}`);
  return [`${candidateCount} verified candidates; ${ranked.length} ranked, ${unranked} kept unranked`, ...lines].join("\n");
}

/** The deterministic B cases. Each calls the real module the app uses. */
async function deterministicProbe(id: string): Promise<{ actual: string; raw: unknown }> {
  const four = ["Aman", "Kiran", "Vijay", "Diksha"];

  if (id === "B07") {
    const participants: OptimizerParticipant[] = [
      { name: "Aman", hard: [], mustDoKeywords: ["paragliding"] },
      { name: "Kiran", hard: [], mustDoKeywords: [] },
      { name: "Vijay", hard: [], mustDoKeywords: [] },
      { name: "Diksha", hard: [{ kind: "excludes", keywords: ["paragliding", "adventure"], reason: "refuses adventure sports" }], mustDoKeywords: [] },
    ];
    const act = activity("Paragliding at Solang", ["paragliding", "adventure"], ["Aman"], ["Kiran", "Vijay"], ["Aman"]);
    const eligible = eligibleParticipants(participants, act);
    return {
      actual: `eligibleParticipants → ${eligible.map((e) => (e.blockedBy ? `${e.name} BLOCKED (${e.blockedBy})` : `${e.name} ok`)).join("; ")}\nvoteStrength = ${voteStrength(act, 4).toFixed(2)} (1 in, 2 maybe of 4)`,
      raw: { eligible, voteStrength: voteStrength(act, 4) },
    };
  }

  if (id === "B08") {
    const viewpoint = activity("Scenic viewpoint", ["viewpoint"], four, [], []);
    const trek = activity("Strenuous trek", ["trek"], ["Aman"], [], []);
    return {
      actual: `voteStrength viewpoint = ${voteStrength(viewpoint, 4).toFixed(2)} (4 in of 4)\nvoteStrength trek = ${voteStrength(trek, 4).toFixed(2)} (1 in of 4)\nviewpoint ranks higher: ${voteStrength(viewpoint, 4) > voteStrength(trek, 4)}`,
      raw: { viewpoint: voteStrength(viewpoint, 4), trek: voteStrength(trek, 4) },
    };
  }

  if (id === "B09") {
    const scuba = activity("Scuba diving", ["scuba"], ["Aman"], [], []);
    return {
      actual: `voteStrength scuba = ${voteStrength(scuba, 4).toFixed(2)} (1 in, 3 skip of 4)\nattendees if placed = Aman only (votesIn)`,
      raw: { voteStrength: voteStrength(scuba, 4), votesIn: scuba.votesIn },
    };
  }

  if (id === "B10") {
    const hawa = activity("Hawa Mahal", ["palace"], ["Aman", "Kiran", "Vijay"], ["Diksha"], []);
    const cafe = activity("Café A", ["cafe"], four, [], []);
    return {
      actual: `voteStrength Café A = ${voteStrength(cafe, 4).toFixed(2)} (4 in)\nvoteStrength Hawa Mahal = ${voteStrength(hawa, 4).toFixed(2)} (3 in, 1 maybe)\nCafé A ranks higher: ${voteStrength(cafe, 4) > voteStrength(hawa, 4)}`,
      raw: { cafe: voteStrength(cafe, 4), hawa: voteStrength(hawa, 4) },
    };
  }

  if (id === "B11") {
    const kiran: OptimizerParticipant = { name: "Kiran", hard: [{ kind: "excludes", keywords: ["trek", "strenuous"], reason: "cannot do strenuous treks" }], mustDoKeywords: [] };
    const trek = activity("Strenuous ridge trek", ["trek", "strenuous"], four, [], []);
    const viewpoint = activity("Gun Hill viewpoint", ["viewpoint"], four, [], []);
    return {
      actual: `excludedFor(Kiran, strenuous trek) = ${JSON.stringify(excludedFor(kiran, trek))}\nexcludedFor(Kiran, viewpoint) = ${JSON.stringify(excludedFor(kiran, viewpoint))}\nNote: accessibility of a viewpoint is NOT verified anywhere — no field for it on Place.`,
      raw: { trek: excludedFor(kiran, trek), viewpoint: excludedFor(kiran, viewpoint), placeHasAccessField: false },
    };
  }

  if (id === "B12") {
    const act = activity("Sunset cruise", ["cruise"], ["Aman"], [], [], 2500);
    return {
      actual: `Per-participant remaining budget: NOT MODELLED. Optimizer budget is group-wide (logistics.budgetPerPersonInr) and is applied as a running total in index.ts (budgetUsed + estCostInr > budget * 1.15). There is no per-person wallet, so no per-person infeasibility flag is produced. Activity cost ₹${act.estCostInr}, Aman votes In, nothing flagged.`,
      raw: { estCostInr: act.estCostInr, perParticipantBudgetModelled: false },
    };
  }

  if (id === "B13") {
    // Mussoorie centre; ask for a café name that exists far away.
    const centre = { lat: 30.4599, lon: 78.0664 };
    const res = await handleResolve(["Leopold Cafe"], centre);
    const body = (await res.json()) as { places?: unknown[]; rejected?: { name: string; reason: string }[] };
    return {
      actual: `handleResolve("Leopold Cafe", centre=Mussoorie) → accepted ${body.places?.length ?? 0}, rejected ${JSON.stringify(body.rejected ?? [])}`,
      raw: body,
    };
  }

  if (id === "B14") {
    const centre = { lat: 26.9124, lon: 75.7873 };
    const res = await handleResolve(["Jaipur Crystal Observatory of Maharaja Vikram"], centre);
    const body = (await res.json()) as { places?: unknown[]; rejected?: unknown[] };
    return {
      actual: `handleResolve(invented attraction, centre=Jaipur) → accepted ${body.places?.length ?? 0}, rejected ${JSON.stringify(body.rejected ?? [])}`,
      raw: body,
    };
  }

  if (id === "B15") {
    const raw = { name: "Jogini Falls", lat: 32.2619, lon: 77.1887, categories: ["tourism.attraction"] };
    const p = normalise(raw, "place", "proposed");
    return {
      actual: `normalise(verified place with no hours/price) → usable=${isUsablePlace(raw)}, openingHours=${String(p.openingHours)}, website=${String(p.website)}. Place has no price field at all; cost is estimated by the optimizer, never claimed as fact.`,
      raw: p,
    };
  }

  if (id === "B16") {
    const payload = { destination: "Goa", groupProfile: { interests: [{ participant: "P1", value: "beaches" }] }, candidates: [{ id: "x", name: "Baga Beach", category: "place" }] };
    const a = aiCacheKey("recommendation.v4", payload);
    const b = aiCacheKey("recommendation.v4", JSON.parse(JSON.stringify(payload)));
    const c = aiCacheKey("recommendation.v4", { ...payload, destination: "Gokarna" });
    return {
      actual: `aiCacheKey identical input → ${a}\nsame input again   → ${b}\nidentical: ${a === b}\nchanged input      → ${c}\ndiffers: ${a !== c}\nrecommendPlaces checks opts.cache.get(key) before any fetch, and returns {fromCache:true} on a hit.`,
      raw: { a, b, c, stable: a === b, sensitive: a !== c },
    };
  }

  return { actual: "(no probe)", raw: null };
}
