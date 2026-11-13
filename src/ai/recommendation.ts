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
  type UnlocatedSuggestion,
} from "../types/recommendation";
import { makePseudonymiser, encodeMessages, type Pseudonymiser } from "./pseudonymise";
import { aiCacheKey } from "./cache";
import { record } from "./telemetry";
import { cleanRecommendations } from "../places/recommendations";
import { isUsablePlace, normalise, categoryFor } from "../places/normalize";
import { withPhotos } from "../places/photos";
import { resolveNames } from "../places/client";
import type { Place, RejectedName } from "../types/place";

export interface RecommendOptions {
  destination: string;
  centre: { lat: number; lon: number };
  /** Already verified — from chat names and category search. */
  candidates: Place[];
  /** Chat-mentioned places whose map lookup needs review. */
  unresolvedPlaces?: RejectedName[];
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
 * are missing. Unlocated names remain ideas to explore; only map-confirmed
 * places receive coordinates and enter the automatic itinerary.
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

  const key = aiCacheKey(RECOMMENDATION_PROMPT_VERSION, { ...payload, unresolvedPlaces: opts.unresolvedPlaces ?? [] });

  if (opts.cache) {
    const hit = await opts.cache.get(key);
    if (hit) {
      record({
        task: "recommend",
        outcome: "cache_hit",
        promptVersion: RECOMMENDATION_PROMPT_VERSION,
        ms: Date.now() - started,
      });
      return { ok: true, result: cleanRecommendations(hit), fromCache: true };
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
  if (verified.recommendations.length === 0 && verified.rejectedSuggestions.length === 0) {
    const reason = "No places or ideas were returned for your destination. Try again.";
    record({ task: "recommend", outcome: "failure", promptVersion: RECOMMENDATION_PROMPT_VERSION, ms: Date.now() - started, reason });
    return { ok: false, reason };
  }

  /** Photographs are fetched once, here, rather than per card on render:
   *  Wikimedia rate-limits hard, and a card must never wait on a network
   *  call to draw. Places without one fall back to their placeholder. */
  const withPictures = await withPhotos(verified.recommendations.map((r) => r.place));
  const photoById = new Map(withPictures.map((p) => [p.id, p]));
  const illustrated = {
    ...verified,
    recommendations: verified.recommendations.map((r) => ({
      ...r,
      place: photoById.get(r.place.id) ?? r.place,
    })),
  };

  record({
    task: "recommend",
    outcome: "success",
    promptVersion: RECOMMENDATION_PROMPT_VERSION,
    ms: Date.now() - started,
    ...(body.usage?.["inputTokens"] !== undefined ? { inputTokens: body.usage["inputTokens"] } : {}),
    ...(body.usage?.["outputTokens"] !== undefined ? { outputTokens: body.usage["outputTokens"] } : {}),
  });

  await opts.cache?.put(key, illustrated);
  return { ok: true, result: illustrated, fromCache: false };
}

/**
 * The verification gate. Nothing here calls a model.
 *
 * Two independent guards: a ranked entry must name an id we supplied, and a
 * suggested name enters the routable list only after geocoding and name
 * matching. Unconfirmed names stay separate as explorable ideas.
 */
export async function verifyRecommendations(
  result: RecommendationResult,
  opts: Pick<RecommendOptions, "candidates" | "centre" | "unresolvedPlaces">,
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

  /**
   * A candidate the model did not rank is still a real, verified place.
   *
   * Asking the model to both rank and suggest made it less thorough at
   * ranking — a run returned 9 entries for 20 candidates, and the missing 11
   * simply vanished from the screen. Verification already proved they exist,
   * so they are kept with no score rather than dropped: the group can still
   * vote for them, they just sort below the ranked ones.
   */
  const ranked = new Set(result.ranked.map((r) => r.placeId));
  const unranked: string[] = [];
  for (const place of opts.candidates) {
    if (ranked.has(place.id)) continue;
    unranked.push(place.name);
    recommendations.push({
      place,
      matchPercent: 0,
      reason: "",
      bestFor: [],
      flags: [],
    });
  }

  const suggestions = result.suggested.filter(
    (s) => !byId.has(s.name) && !opts.candidates.some((c) => c.name.toLowerCase() === s.name.toLowerCase()),
  );

  const finish = (rejected: RejectedName[]): VerifiedRecommendations => {
    const pending: UnlocatedSuggestion[] = (opts.unresolvedPlaces ?? []).map((s) => ({
      ...s, source: "chat", category: categoryFor(s.name),
    }));
    for (const rejection of rejected) {
      const suggestion = suggestions.find((s) => s.name.toLowerCase() === rejection.name.toLowerCase());
      pending.push({
        ...rejection, source: "proposed", category: categoryFor(rejection.name, [], suggestion?.kind),
        ...(suggestion ? { why: pseudo.decodeText(suggestion.why) } : {}),
      });
    }
    return cleanRecommendations({ recommendations, unknownIds, unranked, rejectedSuggestions: pending });
  };

  if (suggestions.length === 0) {
    return finish([]);
  }

  let resolved: Awaited<ReturnType<typeof resolveNames>>;
  try {
    resolved = await resolve(suggestions.map((s) => s.name), opts.centre);
  } catch {
    // Preserve the ideas for exploration without inventing map coordinates.
    return finish(suggestions.map((s) => ({ name: s.name, reason: "lookup failed" })));
  }

  const byName = new Map(suggestions.map((s) => [s.name.toLowerCase(), s]));
  const rejected = [...resolved.rejected];

  for (const raw of resolved.places) {
    if (!isUsablePlace(raw)) {
      rejected.push({ name: raw.query ?? raw.name, reason: "map match needs review" });
      continue;
    }
    // Match back by the name that was asked for: the resolved name often
    // differs from the query.
    const suggestion =
      byName.get((raw.query ?? "").toLowerCase()) ?? byName.get(raw.name.toLowerCase());

    const place = normalise(raw, suggestion?.kind ?? "place", "proposed");
    if (byId.has(place.id)) continue;

    recommendations.push({
      place,
      matchPercent: 0,
      reason: pseudo.decodeText(suggestion?.why ?? ""),
      bestFor: [],
      flags: [],
    });
  }

  return finish(rejected);
}
