import { describe, it, expect } from "vitest";
import { extractText, parseJsonLoosely, shouldFallBack, isTransient } from "../_shared/gemini";

describe("extractText", () => {
  it("prefers output_text when present", () => {
    expect(extractText({ output_text: '{"a":1}' })).toBe('{"a":1}');
  });

  it("takes the final model_output, not the model's thinking", () => {
    const body = {
      steps: [
        { type: "thought", text: "Let me think about this" },
        { type: "model_output", text: '{"answer":true}' },
      ],
    };
    expect(extractText(body)).toBe('{"answer":true}');
  });

  it("walks backwards to the last model_output", () => {
    const body = {
      steps: [
        { type: "model_output", text: "first" },
        { type: "tool_result", text: "noise" },
        { type: "model_output", text: "final" },
      ],
    };
    expect(extractText(body)).toBe("final");
  });

  it("reads text out of a content array", () => {
    const body = {
      steps: [{ type: "model_output", content: [{ text: '{"a":' }, { text: "1}" }] }],
    };
    expect(extractText(body)).toBe('{"a":1}');
  });

  it("returns null when there is no model output", () => {
    expect(extractText({ steps: [{ type: "thought", text: "hm" }] })).toBeNull();
    expect(extractText({})).toBeNull();
  });
});

describe("parseJsonLoosely", () => {
  it("parses plain JSON", () => {
    expect(parseJsonLoosely('{"a":1}')).toEqual({ a: 1 });
  });

  it("strips a markdown fence the model added despite the schema", () => {
    expect(parseJsonLoosely('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJsonLoosely('```\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it("throws on genuinely broken JSON rather than guessing", () => {
    expect(() => parseJsonLoosely("{not json")).toThrow();
  });
});

describe("extractText — the exact live response shape", () => {
  /** Captured from a real gemini-3.5-flash-lite response on 2026-11-12.
   *  Pinned here because the earlier tests encoded an assumed shape: there is
   *  no top-level output_text, the answer sits in content[], and a thought
   *  step precedes it carrying only a signature. */
  const LIVE = {
    status: "completed",
    usage: {
      total_tokens: 30,
      total_input_tokens: 24,
      total_output_tokens: 6,
      total_thought_tokens: 0,
    },
    steps: [
      { signature: "EmAKXgFpFH0Tvsv...", type: "thought" },
      { content: [{ text: '{"greeting": "hello"}', type: "text" }], type: "model_output" },
    ],
    object: "interaction",
    model: "gemini-3.5-flash-lite",
  };

  it("finds the answer in content[], past the thought step", () => {
    expect(extractText(LIVE)).toBe('{"greeting": "hello"}');
  });

  it("does not mistake a signature-only thought step for output", () => {
    expect(extractText(LIVE)).not.toContain("EmAKXgF");
  });
});

describe("shouldFallBack", () => {
  it("falls back on capacity and transient server errors", () => {
    for (const code of [429, 500, 503]) expect(shouldFallBack(code)).toBe(true);
  });

  it("does not fall back on errors that repeat on every model", () => {
    for (const code of [400, 401, 403, 404]) expect(shouldFallBack(code)).toBe(false);
  });
});

describe("isTransient — what is worth trying again", () => {
  it("treats a hang as a busy model, not a broken one", () => {
    const abort = new Error("This operation was aborted");
    abort.name = "AbortError";
    expect(isTransient(abort, abort)).toBe(true);
  });

  it("treats a dropped connection as transient", () => {
    const e = new Error("fetch failed");
    expect(isTransient(e, e)).toBe(true);
  });

  it("does not retry an error that will repeat on every model", () => {
    const e = new Error("Gemini responded 401 for gemini-3.8-flash: invalid key");
    expect(isTransient(e, e)).toBe(false);
  });

  it("does not retry a schema rejection", () => {
    const e = new Error("Gemini responded 400: invalid schema");
    expect(isTransient(e, e)).toBe(false);
  });
});
