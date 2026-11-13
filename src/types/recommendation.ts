import { z } from "zod";
import type { Place, PlaceCategory, RejectedName } from "./place";

/** Task 2 output contract.
 *
 *  Note what is absent: there is no price field and no opening-hours field,
 *  anywhere. The brief says the model must not invent them, and the strongest
 *  form of that guarantee is structural — a field the schema does not define
 *  cannot be filled. Prices and hours come from Geoapify, or are shown as
 *  unknown.
 */

export const RankedPlace = z.object({
  /** Must be one of the IDs supplied in the request. Checked separately —
   *  the schema cannot express "member of this set". */
  placeId: z.string().min(1).max(120),
  matchPercent: z.number().min(0).max(100),
  reason: z.string().min(1).max(120),
  bestFor: z.array(z.string().min(1).max(60)).max(20),
  flags: z
    .array(
      z.object({
        participant: z.string().min(1).max(60),
        constraint: z.string().min(1).max(120),
      }),
    )
    .max(20),
});

/** A place the model believes exists but which JOVI has not verified. Names
 *  only — no id, because the place has no id until the geocoder confirms it. */
export const SuggestedPlace = z.object({
  name: z.string().min(2).max(80),
  why: z.string().min(1).max(120),
  /** What kind of place this is. Without it everything suggested lands under
   *  "Places" and the "Things to do" tab stays empty, because a geocoded name
   *  usually carries no category tags of its own. */
  kind: z.enum(["place", "activity", "cafe"]).default("place"),
});

export const RecommendationResult = z.object({
  ranked: z.array(RankedPlace).max(60),
  suggested: z.array(SuggestedPlace).max(15),
});

export type RecommendationResult = z.infer<typeof RecommendationResult>;
export type RankedPlace = z.infer<typeof RankedPlace>;
export type SuggestedPlace = z.infer<typeof SuggestedPlace>;

/** A recommendation that survived every check, ready for the UI. */
export interface VerifiedRecommendation {
  place: Place;
  matchPercent: number;
  reason: string;
  bestFor: string[];
  flags: { participant: string; constraint: string }[];
}

/** An idea to explore whose location has not been confirmed. No coordinates or score. */
export interface UnlocatedSuggestion extends RejectedName {
  category?: PlaceCategory;
  source?: "chat" | "proposed";
  why?: string;
}

export interface VerifiedRecommendations {
  recommendations: VerifiedRecommendation[];
  /** IDs the model returned that were not in the supplied set. Reported, not
   *  silently swallowed — a non-empty list means the prompt needs work. */
  unknownIds: string[];
  /** Unlocated ideas remain visible for exploration, outside automatic routing. */
  rejectedSuggestions: UnlocatedSuggestion[];
  /** Candidates the model did not rank. They are still shown, unscored —
   *  a non-empty list means the prompt is not getting full coverage. */
  unranked?: string[];
}

export const RECOMMENDATION_JSON_SCHEMA = {
  type: "object",
  properties: {
    ranked: {
      type: "array",
      items: {
        type: "object",
        properties: {
          placeId: { type: "string" },
          matchPercent: { type: "number" },
          reason: { type: "string" },
          bestFor: { type: "array", items: { type: "string" } },
          flags: {
            type: "array",
            items: {
              type: "object",
              properties: {
                participant: { type: "string" },
                constraint: { type: "string" },
              },
              required: ["participant", "constraint"],
            },
          },
        },
        required: ["placeId", "matchPercent", "reason", "bestFor", "flags"],
      },
    },
    suggested: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          why: { type: "string" },
          kind: {
            type: "string",
            enum: ["place", "activity", "cafe"],
            description: "activity = something you do; cafe = somewhere to eat or drink; place = somewhere you go and look",
          },
        },
        required: ["name", "why", "kind"],
      },
    },
  },
  required: ["ranked", "suggested"],
} as const;
