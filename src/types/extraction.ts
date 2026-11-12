import { z } from "zod";

/** What the model is allowed to return for Task 1.
 *
 *  This schema is the contract in both directions: it is sent to Gemini as a
 *  response_format schema, and it validates what comes back. A response that
 *  fails it is discarded, never partially trusted — the chat is untrusted
 *  input, so its derived output is too.
 */

export const PreferenceCategory = z.enum([
  "interest",
  "avoidance",
  "availability",
  "mobility",
  "budget",
  "dietary",
  "accommodation",
  "pace",
]);

export const Strength = z.enum(["hard", "soft", "must_do"]);
export const Scope = z.enum(["person", "group"]);

export const Evidence = z.object({
  messageIndex: z.number().int().min(0),
  quote: z.string().min(1).max(300),
});

export const PreferenceItem = z.object({
  category: PreferenceCategory,
  value: z.string().min(1).max(200),
  strength: Strength,
  scope: Scope,
  structured: z
    .object({
      /** Times are validated by shape, not length. A model that writes a
       *  sentence here has not produced a schedulable value, and accepting it
       *  would push the failure downstream into the optimizer. */
      dayOfWeek: z.string().max(20).optional(),
      startTime: z.string().regex(/^\d{1,2}:\d{2}$/, "expected HH:MM").optional(),
      endTime: z.string().regex(/^\d{1,2}:\d{2}$/, "expected HH:MM").optional(),
      amountInr: z.number().nonnegative().optional(),
      maxWalkKm: z.number().nonnegative().optional(),
    })
    .optional(),
  evidence: Evidence,
  confidence: z.number().min(0).max(1),
});

export const PersonProfile = z.object({
  participant: z.string().min(1).max(60),
  items: z.array(PreferenceItem).max(40),
});

export const Conflict = z.object({
  participants: z.array(z.string().min(1).max(60)).min(1).max(10),
  topic: z.string().min(1).max(120),
  kind: z.enum(["hard_vs_soft", "hard_vs_hard", "budget", "pace"]),
});

export const ExtractionResult = z.object({
  profiles: z.array(PersonProfile).max(20),
  groupSignals: z.object({
    budgetPerPersonInr: z.number().nonnegative().optional(),
    arrivalHint: z.string().max(120).optional(),
    departureHint: z.string().max(120).optional(),
    statedMustDos: z
      .array(z.object({ participant: z.string().max(60), value: z.string().max(200) }))
      .max(30),
  }),
  conflicts: z.array(Conflict).max(20),
  /** Places the group named. These become seed candidates at M6 — the
   *  highest-signal source the M4 benchmark identified. */
  mentionedPlaces: z.array(z.string().min(2).max(80)).max(30),
});

export type ExtractionResult = z.infer<typeof ExtractionResult>;
export type PreferenceItem = z.infer<typeof PreferenceItem>;
export type PersonProfile = z.infer<typeof PersonProfile>;
export type Conflict = z.infer<typeof Conflict>;

/** The same shape as plain JSON Schema, for Gemini's response_format. Kept
 *  hand-written rather than generated so what the model sees is exactly what
 *  is reviewed here. */
export const EXTRACTION_JSON_SCHEMA = {
  type: "object",
  properties: {
    profiles: {
      type: "array",
      items: {
        type: "object",
        properties: {
          participant: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                category: {
                  type: "string",
                  enum: [
                    "interest",
                    "avoidance",
                    "availability",
                    "mobility",
                    "budget",
                    "dietary",
                    "accommodation",
                    "pace",
                  ],
                },
                value: { type: "string" },
                strength: { type: "string", enum: ["hard", "soft", "must_do"] },
                scope: { type: "string", enum: ["person", "group"] },
                structured: {
                  type: "object",
                  properties: {
                    dayOfWeek: { type: "string", description: "One word, e.g. Friday" },
                    startTime: { type: "string", description: "24-hour HH:MM, e.g. 10:00" },
                    endTime: { type: "string", description: "24-hour HH:MM, e.g. 15:00" },
                    amountInr: { type: "number" },
                    maxWalkKm: { type: "number" },
                  },
                },
                evidence: {
                  type: "object",
                  properties: {
                    messageIndex: { type: "integer" },
                    quote: { type: "string" },
                  },
                  required: ["messageIndex", "quote"],
                },
                confidence: { type: "number" },
              },
              required: ["category", "value", "strength", "scope", "evidence", "confidence"],
            },
          },
        },
        required: ["participant", "items"],
      },
    },
    groupSignals: {
      type: "object",
      properties: {
        budgetPerPersonInr: { type: "number" },
        arrivalHint: { type: "string" },
        departureHint: { type: "string" },
        statedMustDos: {
          type: "array",
          items: {
            type: "object",
            properties: { participant: { type: "string" }, value: { type: "string" } },
            required: ["participant", "value"],
          },
        },
      },
      required: ["statedMustDos"],
    },
    conflicts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          participants: { type: "array", items: { type: "string" } },
          topic: { type: "string" },
          kind: {
            type: "string",
            enum: ["hard_vs_soft", "hard_vs_hard", "budget", "pace"],
          },
        },
        required: ["participants", "topic", "kind"],
      },
    },
    mentionedPlaces: { type: "array", items: { type: "string" } },
  },
  required: ["profiles", "groupSignals", "conflicts", "mentionedPlaces"],
} as const;
