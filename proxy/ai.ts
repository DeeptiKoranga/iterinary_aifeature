import { callGemini, parseJsonLoosely, DEFAULT_MODEL } from "./_shared/gemini";
import { json } from "./_shared/secrets";

/**
 * AI orchestration endpoint.
 *
 * Two routes to the model, chosen by environment:
 *
 *   Make.com  — the agreed production path. Set MAKE_EXTRACT_WEBHOOK_URL and
 *               MAKE_SHARED_SECRET and requests relay there, so prompt and
 *               workflow changes happen in the Make scenario.
 *   Direct    — used when no Make webhook is configured, so extraction
 *               quality can be measured before the scenarios exist.
 *
 * Either way the key stays server-side and the response is schema-validated
 * by the caller before anything reaches the UI.
 */

export interface AiRequest {
  task: "extract" | "recommend";
  systemInstruction: string;
  input: string;
  schema: unknown;
  model?: string;
  promptVersion: string;
}

function makeWebhookFor(task: AiRequest["task"]): string | undefined {
  return task === "extract"
    ? process.env["MAKE_EXTRACT_WEBHOOK_URL"]
    : process.env["MAKE_PERSONALIZE_WEBHOOK_URL"];
}

async function viaMake(webhook: string, req: AiRequest): Promise<unknown> {
  const secret = process.env["MAKE_SHARED_SECRET"];
  if (!secret) throw new Error("MAKE_SHARED_SECRET is not configured");

  const res = await fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json", "x-jovi-secret": secret },
    body: JSON.stringify({
      task: req.task,
      promptVersion: req.promptVersion,
      model: req.model ?? DEFAULT_MODEL,
      systemInstruction: req.systemInstruction,
      input: req.input,
      schema: req.schema,
    }),
  });

  if (!res.ok) throw new Error(`Make responded ${res.status}`);

  const body = (await res.json()) as { ok?: boolean; result?: unknown; reason?: string };
  if (body.ok === false) throw new Error(body.reason ?? "Make reported a failure");
  return body.result ?? body;
}

async function direct(req: AiRequest): Promise<{ result: unknown; usage?: unknown; model?: string }> {
  const { text, usage, model } = await callGemini({
    systemInstruction: req.systemInstruction,
    input: req.input,
    schema: req.schema,
    ...(req.model ? { model: req.model } : {}),
  });

  return { result: parseJsonLoosely(text), ...(usage ? { usage } : {}), ...(model ? { model } : {}) };
}

export async function handleAi(req: AiRequest): Promise<Response> {
  const webhook = makeWebhookFor(req.task);
  const started = Date.now();

  try {
    if (webhook) {
      const result = await viaMake(webhook, req);
      return json({ ok: true, via: "make", result, ms: Date.now() - started });
    }

    const { result, usage, model } = await direct(req);
    return json({ ok: true, via: "direct", model, result, usage, ms: Date.now() - started });
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Unexpected error";
    console.error("[ai]", req.task, reason);
    return json({ ok: false, reason, ms: Date.now() - started }, 502);
  }
}
