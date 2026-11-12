/** Choosing the right result for a proposed name.
 *
 *  Geoapify returns the nearest match, which for "Kempty Falls" was "Kempty
 *  APHC" (a health centre) and for "Landour" was "Landour Community hospital".
 *  Both exist and both are near — so distance alone cannot catch them. The
 *  guard has to be whether the returned name is actually the thing asked for.
 */

/** Facility words that make a result the wrong kind of place for a trip. */
const WRONG_KIND =
  /\b(aphc|phc|chc|hospital|clinic|dispensary|health ?cent(re|er)|nursing home|police|thana|chowki|jail|karagar|prison|court|tehsil|municipal|corporation office|inspectorate|post office|bank|atm|petrol|filling station|school|college|university|godown|depot|workshop)\b/i;

/** Words that describe a kind of place rather than identify one. "Falls" is
 *  shared by every waterfall, so matching on it alone is not evidence: it let
 *  "Kempty Falls" resolve to "Latuechoozor Falls", and "Mall Road" to "Nu
 *  Road". A distinctive word has to match too. */
const GENERIC_PLACE_WORD =
  /^(falls?|road|street|lane|beach|park|garden|gardens|temple|church|fort|lake|hill|hills|point|view|viewpoint|market|bazaar|cafe|caf\u00e9|restaurant|hotel|house|museum|palace|bridge|tower|valley|river|peak|square|centre|center|club|resort|the|and|of|at|in|on)$/i;

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

/** Share of the query's words present in the candidate, 0–1. */
export function nameOverlap(query: string, candidate: string): number {
  const q = tokens(query);
  if (q.length === 0) return 0;
  const c = new Set(tokens(candidate));
  return q.filter((t) => c.has(t)).length / q.length;
}

/**
 * True when the match rests on something more than a shared place-type word.
 *
 * A query made entirely of generic words ("Mall Road") has no distinctive
 * token to offer, so it falls back to requiring a full overlap rather than
 * rejecting everything.
 */
export function hasDistinctiveMatch(query: string, candidate: string): boolean {
  const q = tokens(query);
  const distinctive = q.filter((t) => !GENERIC_PLACE_WORD.test(t));
  const c = new Set(tokens(candidate));

  if (distinctive.length === 0) return q.every((t) => c.has(t));
  return distinctive.some((t) => c.has(t));
}

export interface Scored<T> {
  value: T;
  score: number;
}

/**
 * Picks the best candidate for a query, or null if none is good enough.
 *
 * A result of the wrong kind is heavily penalised rather than removed, so a
 * destination genuinely called "… Hospital" can still win if nothing else
 * matches — but "Landour" will never resolve to "Landour Community hospital"
 * when the word "hospital" was not asked for.
 */
export function pickBestMatch<T extends { name: string }>(
  query: string,
  candidates: T[],
  minScore = 0.5,
): T | null {
  const askedForFacility = WRONG_KIND.test(query);

  const scored: Scored<T>[] = candidates.map((value) => {
    let score = nameOverlap(query, value.name);
    if (!askedForFacility && WRONG_KIND.test(value.name)) score -= 0.6;
    // Matching only on "Falls" or "Road" is not a match at all.
    if (!hasDistinctiveMatch(query, value.name)) score -= 0.6;
    return { value, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  return best && best.score >= minScore ? best.value : null;
}

export { WRONG_KIND };
