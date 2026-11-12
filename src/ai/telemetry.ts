/** Counts what the AI layer actually does, so the two-calls-per-trip claim is
 *  demonstrable rather than asserted. */

export interface AiEvent {
  task: "extract" | "recommend";
  outcome: "cache_hit" | "success" | "invalid_response" | "failure" | "fallback";
  promptVersion: string;
  ms: number;
  inputTokens?: number;
  outputTokens?: number;
  reason?: string;
  at: number;
}

const events: AiEvent[] = [];

export function record(event: Omit<AiEvent, "at">): void {
  events.push({ ...event, at: Date.now() });
}

export function summary(): {
  requests: number;
  cacheHits: number;
  failures: number;
  invalid: number;
  fallbacks: number;
  inputTokens: number;
  outputTokens: number;
} {
  return {
    requests: events.filter((e) => e.outcome !== "cache_hit").length,
    cacheHits: events.filter((e) => e.outcome === "cache_hit").length,
    failures: events.filter((e) => e.outcome === "failure").length,
    invalid: events.filter((e) => e.outcome === "invalid_response").length,
    fallbacks: events.filter((e) => e.outcome === "fallback").length,
    inputTokens: events.reduce((n, e) => n + (e.inputTokens ?? 0), 0),
    outputTokens: events.reduce((n, e) => n + (e.outputTokens ?? 0), 0),
  };
}

export function all(): readonly AiEvent[] {
  return events;
}

export function reset(): void {
  events.length = 0;
}
