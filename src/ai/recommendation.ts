import {
  RECOMMENDATION_PROMPT_VERSION,
  RECOMMENDATION_SYSTEM_PROMPT,
  buildRecommendationInput,
} from "./prompts/recommendation.v1";
import {
  RECOMMENDATION_JSON_SCHEMA,
  RecommendationResult,
  type VerifiedRecommendation,
  type VerifiedRecommendations,
} from "../types/recommendation";
import { makePseudonymiser, encodeMessages, type Pseudonymiser } from "./pseudonymise";
import { aiCacheKey } from "./cache";
import { record } from "./telemetry";
import { isUsablePlace, normalise } from "../places/normalize";
import { resolveNames } from "../places/client";
import type { Place } from "../types/place";

export interface RecommendOptions {
  destination: string;
  centre: { lat: number; lon: number };
  /** Already verified — from chat names and category search. */
  candidates: Place[];
  /** Group profile from Task 1, with real participant names. */
  groupProfile: unknown;
  participants: string[];
  cache?: {
    get(key: string): Promise<VerifiedRecommendations | null>;
    put(key: string, value: VerifiedRecommendations): Promise<void>;
  };
}

export type RecommendOutcome =
  | { ok: true; result: VerifiedRecommendations; fromCache: boolean }
  | { ok: false; reason: string };

/**
 * Task 2. One model call per trip, then deterministic verification.
 *
 * The model ranks places that already exist and suggests names for ones that
 * are missing. Nothing it suggests reaches the UI until the geocoder confirms
 * it, and nothing it ranks survives unless the id was one we supplied.
 */
export async function recommendPlaces(opts: RecommendOptions): Promise<RecommendOutcome> {
  const started = Date.now();
  const pseudo = makePseudonymiser(opts.participants);

  // Same name masking as extraction: the profile carries real names otherwise.
  const [masked] = encodeMessages(
    [{ author: "", text: JSON.stringify(opts.groupProfile) }],
    pseudo,
    opts.participants,
  );
  const payload = {
    destination: opts.destination,
    groupProfile: JSON.parse(masked!.text) as unknown,
    candidates: opts.candidates.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
    })),
  };

  const key = aiCacheKey(RECOMMENDATION_PROMPT_VERSION, payload);

  if (opts.cache) {
    const hit = await opts.cache.get(key);
    if (hit) {
      record({
        task: "recommend",
        outcome: "cache_hit",
        promptVersion: RECOMMENDATION_PROMPT_VERSION,
        ms: Date.now() - started,
      });
      return { ok: true, result: hit, fromCache: true };
    }
  }

  let body: { ok?: boolean; result?: unknown; reason?: string; usage?: Record<string, number> };
  try {
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        task: "recommend",
        promptVersion: RECOMMENDATION_PROMPT_VERSION,
        systemInstruction: RECOMMENDATION_SYSTEM_PROMPT,
        input: buildRecommendationInput(payload),
        schema: RECOMMENDATION_JSON_SCHEMA,
      }),
    });
    body = (await res.json()) as typeof body;
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Request failed";
    record({ task: "recommend", outcome: "failure", promptVersion: RECOMMENDATION_PROMPT_VERSION, ms: Date.now() - started, reason });
    return { ok: false, reason };
  }

  if (!body.ok) {
    const reason = body.reason ?? "The model could not be reached";
    record({ task: "recommend", outcome: "failure", promptVersion: RECOMMENDATION_PROMPT_VERSION, ms: Date.now() - started, reason });
    return { ok: false, reason };
  }

  const parsed = RecommendationResult.safeParse(body.result);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const reason = first
      ? `${first.path.join(".")}: ${first.message}`
      : "Response did not match the schema";
    record({ task: "recommend", outcome: "invalid_response", promptVersion: RECOMMENDATION_PROMPT_VERSION, ms: Date.now() - started, reason });
    return { ok: false, reason };
  }

  const verified = await verifyRecommendations(parsed.data, opts, pseudo);

  record({
    task: "recommend",
    outcome: "success",
    promptVersion: RECOMMENDATION_PROMPT_VERSION,
    ms: Date.now() - started,
    ...(body.usage?.["inputTokens"] !== undefined ? { inputTokens: body.usage["inputTokens"] } : {}),
    ...(body.usage?.["outputTokens"] !== undefined ? { outputTokens: body.usage["outputTokens"] } : {}),
  });

  await opts.cache?.put(key, verified);
  return { ok: true, result: verified, fromCache: false };
}

/**
 * The verification gate. Nothing here calls a model.
 *
 * Two independent guards: a ranked entry must name an id we supplied, and a
 * suggested name must survive geocoding plus the name-match check that caught
 * "Kempty Falls" resolving to a health centre.
 */
export async function verifyRecommendations(
  result: RecommendationResult,
  opts: Pick<RecommendOptions, "candidates" | "centre">,
  pseudo: Pseudonymiser,
  resolve: typeof resolveNames = resolveNames,
): Promise<VerifiedRecommendations> {
  const byId = new Map(opts.candidates.map((p) => [p.id, p]));
  const recommendations: VerifiedRecommendation[] = [];
  const unknownIds: string[] = [];

  for (const entry of result.ranked) {
    const place = byId.get(entry.placeId);
    if (!place) {
      unknownIds.push(entry.placeId);
      continue;
    }
    recommendations.push({
      place,
      matchPercent: entry.matchPercent,
      reason: pseudo.decodeText(entry.reason),
      bestFor: entry.bestFor.map((n) => pseudo.decode(n)),
      flags: entry.flags.map((f) => ({
        participant: pseudo.decode(f.participant),
        constraint: pseudo.decodeText(f.constraint),
      })),
    });
  }

  const suggestions = result.suggested.filter(
    (s) => !byId.has(s.name) && !opts.candidates.some((c) => c.name.toLowerCase() === s.name.toLowerCase()),
  );

  if (suggestions.length === 0) {
    return { recommendations, unknownIds, rejectedSuggestions: [] };
  }

  let resolved: Awaited<ReturnType<typeof resolveNames>>;
  try {
    resolved = await resolve(suggestions.map((s) => s.name), opts.centre);
  } catch {
    // A failed lookup must not invent places: drop every suggestion.
    return {
      recommendations,
      unknownIds,
      rejectedSuggestions: suggestions.map((s) => ({ name: s.name, reason: "lookup failed" })),
    };
  }

  const whyByName = new Map(suggestions.map((s) => [s.name.toLowerCase(), s.why]));

  for (const raw of resolved.places) {
    if (!isUsablePlace(raw)) continue;
    const place = normalise(raw, "place", "proposed");
    if (byId.has(place.id)) continue;

    // Match back by the name that was asked for: the resolved name often
    // differs from the query.
    const why =
      whyByName.get((raw.query ?? "").toLowerCase()) ??
      whyByName.get(raw.name.toLowerCase()) ??
      "";

    recommendations.push({
      place,
      matchPercent: 0,
      reason: pseudo.decodeText(why),
      bestFor: [],
      flags: [],
    });
  }

  return { recommendations, unknownIds, rejectedSuggestions: resolved.rejected };
}
