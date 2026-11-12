/** Gemini Interactions API client. Server-side only.
 *
 *  Shape verified against Google's live docs on 2026-11-12. The Interactions
 *  API replaced generateContent as the recommended interface in June 2026, so
 *  older generateContent examples do not apply here.
 */

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";

/** Tried in order. The heavier Flash models return 503 "high demand" on the
 *  free tier often enough that a single model is not dependable — verified
 *  2026-11-12, when 3.8 and 3.6 were both unavailable and both Lite models
 *  served normally. */
export const MODEL_CHAIN = [
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;

export const DEFAULT_MODEL = MODEL_CHAIN[0];

/** Status codes worth trying the next model for: capacity and transient
 *  server faults. An auth or quota error repeats on every model, so retrying
 *  it only wastes time. */
function shouldFallBack(status: number): boolean {
  return status === 503 || status === 500 || status === 429;
}

export interface GeminiRequest {
  model?: string;
  systemInstruction: string;
  input: string;
  /** JSON Schema the response must satisfy. */
  schema: unknown;
  /** Milliseconds before the request is abandoned. */
  timeoutMs?: number;
}

export interface GeminiResult {
  /** Which model actually answered, after any fallback. */
  model?: string;
  text: string;
  usage?: { inputTokens?: number; outputTokens?: number; thoughtTokens?: number };
}

interface InteractionStep {
  type?: string;
  text?: string;
  content?: unknown;
}

/** Verified against a live response on 2026-11-12. The usage field names are
 *  `total_input_tokens` / `total_output_tokens`, not `input_tokens` — getting
 *  this wrong records zero tokens silently rather than failing. */
interface InteractionResponse {
  status?: string;
  output_text?: string;
  steps?: InteractionStep[];
  usage?: {
    total_input_tokens?: number;
    total_output_tokens?: number;
    total_thought_tokens?: number;
  };
  error?: { message?: string };
}

/** Pulls the model's final text out of an Interaction. The response carries a
 *  step-by-step history including the model's own thinking, so taking the
 *  first text found would sometimes return reasoning instead of the answer. */
function extractText(body: InteractionResponse): string | null {
  if (typeof body.output_text === "string" && body.output_text.trim()) {
    return body.output_text;
  }

  const steps = body.steps ?? [];
  // Walk backwards: the final model_output is the answer.
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (!step || step.type !== "model_output") continue;
    if (typeof step.text === "string" && step.text.trim()) return step.text;
    const fromContent = textFromContent(step.content);
    if (fromContent) return fromContent;
  }

  return null;
}

function textFromContent(content: unknown): string | null {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return null;

  const parts: string[] = [];
  for (const part of content) {
    if (typeof part === "string") parts.push(part);
    else if (part && typeof part === "object" && "text" in part) {
      const text = (part as { text?: unknown }).text;
      if (typeof text === "string") parts.push(text);
    }
  }
  return parts.length > 0 ? parts.join("") : null;
}

/**
 * Calls Gemini, falling back down the model chain on capacity errors.
 *
 * Pass `model` to pin one exactly — the quality gate does this, because
 * comparing models is pointless if the call silently uses a different one.
 */
/** Free-tier capacity comes and goes within seconds, so a whole pass down the
 *  chain can fail and the next one succeed. Two short waits cost a few
 *  seconds and turn most failures into successes. */
const RETRY_DELAYS_MS = [1_500, 4_000];

export async function callGemini(req: GeminiRequest): Promise<GeminiResult> {
  const chain = req.model ? [req.model] : [...MODEL_CHAIN];
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    for (const model of chain) {
      try {
        return await callOnce(req, model);
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (!isTransient(err, lastError)) throw lastError;
      }
    }

    const wait = RETRY_DELAYS_MS[attempt];
    if (wait !== undefined) await delay(wait);
  }

  throw lastError ?? new Error("No model available");
}

/** A hang counts as transient: an overloaded endpoint can accept the
 *  connection and never answer, which is indistinguishable from a crash
 *  unless it is handled deliberately. */
function isTransient(err: unknown, asError: Error): boolean {
  if (err instanceof CapacityError) return true;
  return asError.name === "AbortError" || /aborted|timed? ?out|fetch failed|network/i.test(asError.message);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Thrown when a model is busy rather than wrong, so the caller knows the
 *  next model in the chain is worth trying. */
class CapacityError extends Error {}

async function callOnce(req: GeminiRequest, model: string): Promise<GeminiResult> {
  const key = process.env["GEMINI_API_KEY"];
  if (!key) throw new Error("GEMINI_API_KEY is not configured");

  /** Per-model, not per-call: the chain may try several, so a long wait on
   *  each would add up past any reasonable total. */
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), req.timeoutMs ?? 20_000);

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "x-goog-api-key": key,
        "content-type": "application/json",
        "Api-Revision": API_REVISION,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        system_instruction: req.systemInstruction,
        input: req.input,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: req.schema,
        },
        /** The Interactions API stores requests by default for server-side
         *  conversation state. JOVI needs no continuity between calls, and
         *  the input contains other people's chat, so opt out. */
        store: false,
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      // Never echo headers — they carry the key.
      const message = `Gemini responded ${res.status} for ${model}: ${detail.slice(0, 200)}`;
      throw shouldFallBack(res.status) ? new CapacityError(message) : new Error(message);
    }

    const body = (await res.json()) as InteractionResponse;
    if (body.error?.message) throw new Error(`Gemini error: ${body.error.message}`);
    if (body.status && body.status !== "completed") {
      throw new Error(`Gemini interaction status: ${body.status}`);
    }

    const text = extractText(body);
    if (!text) throw new Error("Gemini returned no model output");

    return {
      model,
      text,
      ...(body.usage
        ? {
            usage: {
              ...(body.usage.total_input_tokens !== undefined
                ? { inputTokens: body.usage.total_input_tokens }
                : {}),
              ...(body.usage.total_output_tokens !== undefined
                ? { outputTokens: body.usage.total_output_tokens }
                : {}),
              ...(body.usage.total_thought_tokens !== undefined
                ? { thoughtTokens: body.usage.total_thought_tokens }
                : {}),
            },
          }
        : {}),
    };
  } finally {
    clearTimeout(timeout);
  }
}

/** Models sometimes wrap JSON in a markdown fence despite a schema. Strips it
 *  before parsing rather than failing a response that is otherwise correct. */
export function parseJsonLoosely(text: string): unknown {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return JSON.parse(fenced?.[1] ?? trimmed);
}

export { extractText, API_REVISION, ENDPOINT, CapacityError, shouldFallBack, isTransient, RETRY_DELAYS_MS };
