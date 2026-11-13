import { isSamePlace, normaliseName } from "../../proxy/_shared/placeName";
import type { VerifiedRecommendations, VerifiedRecommendation, UnlocatedSuggestion } from "../types/recommendation";
import { categoryFor } from "./normalize";

/** Also repairs saved results without changing the IDs used for votes. */
export function cleanRecommendations(result: VerifiedRecommendations, mentionedPlaces: string[] = []): VerifiedRecommendations {
  const recommendations: VerifiedRecommendation[] = [];
  for (const rec of result.recommendations) {
    const duplicate = recommendations.find((r) => r.place.id === rec.place.id || isSamePlace(r.place, rec.place));
    if (duplicate) {
      duplicate.bestFor = [...new Set([...duplicate.bestFor, ...rec.bestFor])];
      for (const flag of rec.flags) {
        if (!duplicate.flags.some((f) => f.participant === flag.participant && f.constraint === flag.constraint)) duplicate.flags.push(flag);
      }
      continue;
    }
    recommendations.push({
      ...rec,
      flags: [...rec.flags],
      place: { ...rec.place, category: categoryFor(rec.place.name, rec.place.rawCategories, rec.place.category) },
    });
  }
  const mapped = new Set(recommendations.map((r) => normaliseName(r.place.name)));
  const mentioned = new Set(mentionedPlaces.map(normaliseName));
  const pending = new Map<string, UnlocatedSuggestion>();
  for (const suggestion of result.rejectedSuggestions) {
    const key = normaliseName(suggestion.name);
    if (!key || mapped.has(key)) continue;
    const previous = pending.get(key);
    const source = mentioned.has(key) ? "chat" : suggestion.source;
    if (previous && !(source === "chat" && previous.source !== "chat")) continue;
    pending.set(key, {
      ...suggestion, name: suggestion.name.trim(),
      category: categoryFor(suggestion.name, [], suggestion.category),
      ...(source ? { source } : {}),
    });
  }
  return { ...result, recommendations, rejectedSuggestions: [...pending.values()] };
}


/** Stable vote key for an idea without map coordinates. */
export function unlocatedPlaceId(name: string): string {
  return `unlocated:${normaliseName(name)}`;
}
