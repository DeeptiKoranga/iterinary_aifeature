import {
  EXTRACTION_PROMPT_VERSION,
  EXTRACTION_SYSTEM_PROMPT,
  buildExtractionInput,
} from "./prompts/extraction.v1";
import { EXTRACTION_JSON_SCHEMA, ExtractionResult, PreferenceItem, Conflict } from "../types/extraction";
import { makePseudonymiser, encodeMessages } from "./pseudonymise";
import { aiCacheKey } from "./cache";
import { normaliseExtractionTimes, completeAvailability } from "./normaliseTimes";
import { record } from "./telemetry";
import { applyGuards } from "./guards";
import type { ParsedChat } from "../whatsapp/parser";
import { SAMPLE_EXTRACTION, looksLikeSampleChat } from "./fixtures/sampleExtraction";

export interface ExtractOptions {
  destination: string;
  chat: ParsedChat;
  /** Cache lookup and store, supplied by the caller so this stays testable. */
  cache?: {
    get(key: string): Promise<ExtractionResult | null>;
    put(key: string, value: ExtractionResult): Promise<void>;
  };
}

export type ExtractOutcome =
  | {
      ok: true;
      result: ExtractionResult;
      fromCache: boolean;
      /** True when the model could not be reached and a saved example was
       *  used instead. The UI must say so — see Preferences. */
      fromFallback?: boolean;
    }
  | { ok: false; reason: string };

/**
 * Task 1. One call per trip, cached by prompt version and input hash.
 *
 * Names are replaced with placeholders before the request and restored after,
 * so the roster never leaves the browser. The response is validated against
 * the schema and against the roster — a profile for someone who is not in the
 * chat is a failure, not something to tidy up.
 */
export async function extractPreferences(opts: ExtractOptions): Promise<ExtractOutcome> {
  const started = Date.now();
  const { chat, destination } = opts;

  if (chat.messages.length === 0) {
    return { ok: false, reason: "No messages to read" };
  }

  const pseudo = makePseudonymiser(chat.participants);
  const payload = {
    destination,
    participants: pseudo.placeholders(),
    messages: encodeMessages(
      chat.messages.map((m) => ({ i: m.i, author: m.author, text: m.text })),
      pseudo,
      chat.participants,
    ),
  };

  const key = aiCacheKey(EXTRACTION_PROMPT_VERSION, payload);

  if (opts.cache) {
    const hit = await opts.cache.get(key);
    if (hit) {
      record({
        task: "extract",
        outcome: "cache_hit",
        promptVersion: EXTRACTION_PROMPT_VERSION,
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
        task: "extract",
        promptVersion: EXTRACTION_PROMPT_VERSION,
        systemInstruction: EXTRACTION_SYSTEM_PROMPT,
        input: buildExtractionInput(payload),
        schema: EXTRACTION_JSON_SCHEMA,
      }),
    });
    body = (await res.json()) as typeof body;
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Request failed";
    record({ task: "extract", outcome: "failure", promptVersion: EXTRACTION_PROMPT_VERSION, ms: Date.now() - started, reason });
    return fallbackOr(chat, reason);
  }

  if (!body.ok) {
    const reason = body.reason ?? "The model could not be reached";
    record({ task: "extract", outcome: "failure", promptVersion: EXTRACTION_PROMPT_VERSION, ms: Date.now() - started, reason });
    return fallbackOr(chat, reason);
  }

  const validated = validateExtraction(body.result, pseudo.placeholders(), payload.messages);
  if (!validated.ok) {
    record({ task: "extract", outcome: "invalid_response", promptVersion: EXTRACTION_PROMPT_VERSION, ms: Date.now() - started, reason: validated.reason });
    // A malformed response is as unusable as no response, so the same
    // fallback applies rather than dead-ending the journey.
    return fallbackOr(chat, validated.reason);
  }

  const restored = restoreNames(validated.result, pseudo.decode, pseudo.decodeText);

  /** The prompt asks the model not to obey the chat, not to price a sarcastic
   *  figure and not to speak for the group. Run v0 showed it does all three
   *  anyway, so the rules are enforced here rather than requested there. */
  const { result: guarded, report } = applyGuards(restored, chat.participants);
  if (
    report.dropped.length > 0 ||
    report.demoted.length > 0 ||
    report.downgraded.length > 0 ||
    report.upgraded.length > 0 ||
    report.budgetCleared
  ) {
    console.warn("[extract] guards fired", report);
  }

  record({
    task: "extract",
    outcome: "success",
    promptVersion: EXTRACTION_PROMPT_VERSION,
    ms: Date.now() - started,
    ...(body.usage?.["inputTokens"] !== undefined ? { inputTokens: body.usage["inputTokens"] } : {}),
    ...(body.usage?.["outputTokens"] !== undefined ? { outputTokens: body.usage["outputTokens"] } : {}),
  });

  await opts.cache?.put(key, guarded);
  return { ok: true, result: guarded, fromCache: false };
}

/** Offers the saved example only for the bundled sample chat. For any other
 *  chat the honest answer is the failure, because a saved example would be
 *  someone else's preferences presented as this group's. */
function fallbackOr(chat: ParsedChat, reason: string): ExtractOutcome {
  if (looksLikeSampleChat(chat.participants)) {
    record({
      task: "extract",
      outcome: "fallback",
      promptVersion: EXTRACTION_PROMPT_VERSION,
      ms: 0,
      reason,
    });
    return { ok: true, result: SAMPLE_EXTRACTION, fromCache: false, fromFallback: true };
  }
  return { ok: false, reason };
}

/** Schema check plus the roster check the schema cannot express. */
export function validateExtraction(
  value: unknown,
  roster: string[],
  messages?: { i: number; author: string; text: string }[],
): { ok: true; result: ExtractionResult } | { ok: false; reason: string } {
  const parsed = ExtractionResult.safeParse(
    dropInvalidEntries(completeAvailability(normaliseExtractionTimes(repairQuirks(value)))),
  );
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      reason: first ? `${first.path.join(".")}: ${first.message}` : "Response did not match the schema",
    };
  }

  const known = new Set(roster);
  const invented = parsed.data.profiles.map((p) => p.participant).filter((n) => !known.has(n));
  if (invented.length > 0) {
    return { ok: false, reason: `Invented participants: ${invented.join(", ")}` };
  }

  return { ok: true, result: messages ? checkEvidence(parsed.data, messages) : parsed.data };
}

/** The Make route does not enforce the category enum, so a must-do can arrive
 *  as `category: "must_do"`. That is a strength, not a category; dropping the
 *  item would silently lose someone's must-do, so it is filed as an interest.
 *  Empty hint strings (strict output fills every field) mean "not stated". */
function repairQuirks(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const v = value as { profiles?: unknown; groupSignals?: unknown };
  const signals =
    v.groupSignals && typeof v.groupSignals === "object"
      ? Object.fromEntries(
          Object.entries(v.groupSignals).filter(
            ([k, s]) => !((k === "arrivalHint" || k === "departureHint") && s === ""),
          ),
        )
      : v.groupSignals;
  return {
    ...v,
    groupSignals: signals,
    profiles: Array.isArray(v.profiles)
      ? v.profiles.map((p) => {
          const items = (p as { items?: unknown } | null)?.items;
          if (!Array.isArray(items)) return p;
          return {
            ...p,
            items: items.map((i) =>
              i && typeof i === "object" && (i as { category?: unknown }).category === "must_do"
                ? { ...i, category: "interest", strength: "must_do" }
                : i,
            ),
          };
        })
      : v.profiles,
  };
}

/** One malformed preference or conflict (an invented category, say) is
 *  dropped on its own instead of discarding the whole response. Every entry
 *  kept still passes the full schema; the top-level shape stays strict. */
function dropInvalidEntries(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const v = value as { profiles?: unknown; conflicts?: unknown };
  const keep = (list: unknown, schema: { safeParse(x: unknown): { success: boolean } }) =>
    Array.isArray(list) ? list.filter((x) => schema.safeParse(x).success) : list;
  return {
    ...v,
    profiles: Array.isArray(v.profiles)
      ? v.profiles.map((p) =>
          p && typeof p === "object" ? { ...p, items: keep((p as { items?: unknown }).items, PreferenceItem) } : p,
        )
      : v.profiles,
    conflicts: keep(v.conflicts, Conflict),
  };
}

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Items must cite a message their own participant wrote. One citing someone
 *  else's message is attributing that person's wish to the wrong member, so it
 *  is dropped. A right-message paraphrase keeps the item but swaps in the real
 *  text, so evidence shown to the group is always verbatim. */
export function checkEvidence(
  result: ExtractionResult,
  messages: { i: number; author: string; text: string }[],
): ExtractionResult {
  const byIndex = new Map(messages.map((m) => [m.i, m]));
  return {
    ...result,
    profiles: result.profiles.map((p) => ({
      ...p,
      items: p.items.flatMap((item) => {
        const msg = byIndex.get(item.evidence.messageIndex);
        if (!msg || msg.author !== p.participant) return [];
        if (squash(msg.text).includes(squash(item.evidence.quote))) return [item];
        return [{ ...item, evidence: { ...item.evidence, quote: msg.text.slice(0, 300) } }];
      }),
    })),
  };
}

function restoreNames(
  result: ExtractionResult,
  decode: (n: string) => string,
  decodeText: (t: string) => string,
): ExtractionResult {
  return {
    ...result,
    profiles: result.profiles.map((p) => ({
      participant: decode(p.participant),
      items: p.items.map((item) => ({
        ...item,
        value: decodeText(item.value),
        evidence: { ...item.evidence, quote: decodeText(item.evidence.quote) },
      })),
    })),
    groupSignals: {
      ...result.groupSignals,
      statedMustDos: result.groupSignals.statedMustDos.map((m) => ({
        participant: decode(m.participant),
        value: decodeText(m.value),
      })),
    },
    conflicts: result.conflicts.map((c) => ({
      ...c,
      participants: c.participants.map(decode),
      topic: decodeText(c.topic),
    })),
  };
}
