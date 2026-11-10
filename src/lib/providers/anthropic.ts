import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { RoamlyAIError, type Provider, type GroundedResult, type StructuredResult } from "./types";

export const DEFAULT_ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

function classify(err: unknown): RoamlyAIError {
  if (err instanceof RoamlyAIError) return err;
  if (err instanceof Anthropic.AuthenticationError)
    return new RoamlyAIError("no_credentials", "The Anthropic API key was rejected.");
  if (err instanceof Anthropic.RateLimitError)
    return new RoamlyAIError("rate_limited", "Rate limited. Try again shortly.");
  if (err instanceof Anthropic.APIError)
    return new RoamlyAIError("upstream", `Model API error ${err.status}: ${err.message}`);
  return new RoamlyAIError("upstream", err instanceof Error ? err.message : String(err));
}

export function anthropicProvider(model = DEFAULT_ANTHROPIC_MODEL): Provider {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new RoamlyAIError("no_credentials", "ANTHROPIC_API_KEY is not set.");
  }
  const client = new Anthropic();

  return {
    name: "anthropic",
    model,

    async structured<S extends z.ZodType>(opts: {
      schema: S;
      system: string;
      user: string;
      maxTokens?: number;
      lowVariability?: boolean;
    }): Promise<StructuredResult<z.infer<S>>> {
      try {
        const res = await client.messages.parse({
          model,
          max_tokens: opts.maxTokens ?? 16000,
          system: opts.system,
          output_config: { format: zodOutputFormat(opts.schema), effort: "medium" },
          messages: [{ role: "user", content: opts.user }],
        });
        if (res.stop_reason === "refusal")
          throw new RoamlyAIError("model_refused", "The model declined this request.");
        if (!res.parsed_output)
          throw new RoamlyAIError("invalid_output", "Output did not match the expected shape.");
        return {
          value: res.parsed_output,
          model,
          usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens },
        };
      } catch (err) {
        throw classify(err);
      }
    },

    async grounded(opts: { system: string; user: string; maxTokens?: number }): Promise<GroundedResult> {
      try {
        const res = await client.messages.create({
          model,
          max_tokens: opts.maxTokens ?? 16000,
          system: opts.system,
          tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 6 }],
          messages: [{ role: "user", content: opts.user }],
        });
        if (res.stop_reason === "refusal")
          throw new RoamlyAIError("model_refused", "The model declined this research request.");

        let text = "";
        const sources: GroundedResult["sources"] = [];
        for (const block of res.content) {
          if (block.type === "text") text += block.text;
          if (block.type === "web_search_tool_result") {
            const c = block.content as unknown;
            if (Array.isArray(c)) {
              for (const r of c as { url?: string; title?: string }[]) {
                sources.push({ url: r.url ?? null, title: r.title ?? null });
              }
            }
          }
        }
        return {
          model,
          text,
          sources,
          grounded: sources.length > 0,
          usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens },
        };
      } catch (err) {
        throw classify(err);
      }
    },
  };
}
