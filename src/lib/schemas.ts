import { z } from "zod";

/**
 * Structured AI output contracts -- PART L of the spec.
 *
 * Rule that runs through all of them: `null` means "we do not know".
 * The model is instructed never to substitute a plausible-looking number for
 * a fact it could not find, and these schemas make an omission explicit
 * rather than silently defaulting to 0.
 */

export const TripRequirementsSchema = z.object({
  destination: z.string(),
  duration_days: z.number().int().positive().nullable(),
  start_date: z.string().nullable(),
  group_size: z.number().int().positive().nullable(),
  budget_total: z.number().nonnegative().nullable(),
  currency: z.string().default("INR"),
  travel_pace: z.enum(["relaxed", "moderate", "packed"]).nullable(),
  clarification_required: z.array(z.string()).default([]),
});
export type TripRequirements = z.infer<typeof TripRequirementsSchema>;

/** Spec section 28. */
export const PreferenceSchema = z.object({
  member_id: z.string(),
  interests: z.array(z.string()).default([]),
  dislikes: z.array(z.string()).default([]),
  travel_pace: z.enum(["relaxed", "moderate", "packed"]).nullable(),
  budget_limit: z.number().nonnegative().nullable(),
  hard_constraints: z.array(z.string()).default([]),
  soft_preferences: z.array(z.string()).default([]),
  clarification_required: z.boolean().default(false),
  clarification_questions: z.array(z.string()).default([]),
});
export type Preference = z.infer<typeof PreferenceSchema>;

export const SourceSchema = z.object({
  url: z.string().nullable(),
  title: z.string().nullable(),
  snippet: z.string().nullable(),
});

/** Spec section 29. */
export const ActivitySchema = z.object({
  name: z.string(),
  destination: z.string(),
  category: z.string(),
  description: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  estimated_duration_minutes: z.number().int().positive().nullable(),
  cost_min: z.number().nonnegative().nullable(),
  cost_max: z.number().nonnegative().nullable(),
  currency: z.string().default("INR"),
  sources: z.array(SourceSchema).default([]),
  verification_status: z.enum(["verified", "partial", "unverified"]),
  unknown_fields: z.array(z.string()).default([]),
  matches_members: z.array(z.string()).default([]),
});
export type Activity = z.infer<typeof ActivitySchema>;

export const ActivityResearchSchema = z.object({
  activities: z.array(ActivitySchema),
});

/** Group conflict reconciliation -- spec sections 24.6 and 9.5. */
export const ReconciliationSchema = z.object({
  conflicts: z
    .array(
      z.object({
        topic: z.string(),
        members_for: z.array(z.string()).default([]),
        members_against: z.array(z.string()).default([]),
        severity: z.enum(["low", "medium", "high"]),
        proposed_compromise: z.string(),
        rationale: z.string(),
      }),
    )
    .default([]),
  shared_interests: z.array(z.string()).default([]),
  optional_individual_activities: z
    .array(z.object({ member_id: z.string(), activity: z.string(), reason: z.string() }))
    .default([]),
  unmet_hard_constraints: z.array(z.string()).default([]),
});
export type Reconciliation = z.infer<typeof ReconciliationSchema>;

/** Spec section 30. Times are "HH:MM" 24h local. */
export const StopSchema = z.object({
  place_id: z.string(),
  place_name: z.string(),
  start_time: z.string().regex(/^\d{2}:\d{2}$/),
  end_time: z.string().regex(/^\d{2}:\d{2}$/),
  why: z.string(),
  serves_members: z.array(z.string()).default([]),
  optional: z.boolean().default(false),
});

export const ItineraryDraftSchema = z.object({
  days: z.array(
    z.object({
      day: z.number().int().positive(),
      theme: z.string().nullable(),
      stops: z.array(StopSchema),
    }),
  ),
  tradeoffs: z.array(z.string()).default([]),
  infeasible: z.boolean().default(false),
  infeasible_reason: z.string().nullable().default(null),
});
export type ItineraryDraft = z.infer<typeof ItineraryDraftSchema>;

export const RevisionSchema = z.object({
  understood_as: z.string(),
  itinerary: ItineraryDraftSchema,
  changes: z
    .array(
      z.object({
        kind: z.enum(["added", "removed", "moved", "retimed", "unchanged_note"]),
        description: z.string(),
        day: z.number().int().nullable(),
      }),
    )
    .default([]),
  cannot_satisfy: z.array(z.string()).default([]),
});
export type Revision = z.infer<typeof RevisionSchema>;
