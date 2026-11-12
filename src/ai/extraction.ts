import {
  EXTRACTION_PROMPT_VERSION,
  EXTRACTION_SYSTEM_PROMPT,
  buildExtractionInput,
} from "./prompts/extraction.v1";
import { EXTRACTION_JSON_SCHEMA, ExtractionResult } from "../types/extraction";
import { makePseudonymiser, encodeMessages } from "./pseudonymise";
import { aiCacheKey } from "./cache";
import { normaliseExtractionTimes, completeAvailability } from "./normaliseTimes";
import { record } from "./telemetry";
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

  const validated = validateExtraction(body.result, pseudo.placeholders());
  if (!validated.ok) {
    record({ task: "extract", outcome: "invalid_response", promptVersion: EXTRACTION_PROMPT_VERSION, ms: Date.now() - started, reason: validated.reason });
    // A malformed response is as unusable as no response, so the same
    // fallback applies rather than dead-ending the journey.
    return fallbackOr(chat, validated.reason);
  }

  const restored = restoreNames(validated.result, pseudo.decode, pseudo.decodeText);

  record({
    task: "extract",
    outcome: "success",
    promptVersion: EXTRACTION_PROMPT_VERSION,
    ms: Date.now() - started,
    ...(body.usage?.["inputTokens"] !== undefined ? { inputTokens: body.usage["inputTokens"] } : {}),
    ...(body.usage?.["outputTokens"] !== undefined ? { outputTokens: body.usage["outputTokens"] } : {}),
  });

  await opts.cache?.put(key, restored);
  return { ok: true, result: restored, fromCache: false };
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
): { ok: true; result: ExtractionResult } | { ok: false; reason: string } {
  const parsed = ExtractionResult.safeParse(
    completeAvailability(normaliseExtractionTimes(value)),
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

  return { ok: true, result: parsed.data };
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
