import type { z } from "zod";

/**
 * Gemini's responseSchema accepts an OpenAPI 3.0 subset, not full JSON Schema.
 * Zod emits draft JSON Schema, so we sanitise it:
 *   - nullable unions (anyOf [T, null] / type ["string","null"]) -> nullable: true
 *   - drop keywords Gemini rejects ($schema, additionalProperties, const, ...)
 *   - keep property order so the model fills fields in a sensible sequence
 */
type JsonSchema = Record<string, unknown>;

const DROP = new Set([
  "$schema", "$id", "$ref", "additionalProperties", "const", "default",
  "definitions", "$defs", "exclusiveMinimum", "exclusiveMaximum",
  "patternProperties", "allOf", "oneOf", "not", "examples",
]);

function isNullType(s: unknown): boolean {
  return typeof s === "object" && s !== null && (s as JsonSchema).type === "null";
}

export function toGeminiSchema(input: unknown): JsonSchema {
  if (typeof input !== "object" || input === null) return {};
  const src = input as JsonSchema;
  const out: JsonSchema = {};
  let nullable = false;

  // anyOf: [T, {type: "null"}]  ->  T with nullable
  if (Array.isArray(src.anyOf)) {
    const variants = src.anyOf as unknown[];
    const nonNull = variants.filter((v) => !isNullType(v));
    if (nonNull.length !== variants.length) nullable = true;
    if (nonNull.length === 1) {
      Object.assign(out, toGeminiSchema(nonNull[0]));
      if (nullable) out.nullable = true;
      if (typeof src.description === "string") out.description = src.description;
      return out;
    }
    // A genuine union Gemini cannot express: fall back to a free-form string.
    return { type: "string", ...(nullable ? { nullable: true } : {}) };
  }

  for (const [k, v] of Object.entries(src)) {
    if (DROP.has(k)) continue;

    if (k === "type") {
      if (Array.isArray(v)) {
        const types = (v as string[]).filter((t) => t !== "null");
        if (types.length !== v.length) nullable = true;
        out.type = types[0] ?? "string";
      } else {
        out.type = v;
      }
      continue;
    }

    if (k === "properties" && typeof v === "object" && v !== null) {
      const props: JsonSchema = {};
      for (const [pk, pv] of Object.entries(v as JsonSchema)) {
        props[pk] = toGeminiSchema(pv);
      }
      out.properties = props;
      out.propertyOrdering = Object.keys(props);
      continue;
    }

    if (k === "items") {
      out.items = toGeminiSchema(v);
      continue;
    }

    out[k] = v;
  }

  if (nullable) out.nullable = true;
  // Gemini rejects an object with no properties.
  if (out.type === "object" && !out.properties) out.type = "string";
  return out;
}

export function zodToGemini(schema: z.ZodType): JsonSchema {
  // zod v4 ships its own JSON Schema emitter.
  const z4 = schema as unknown as { toJSONSchema?: () => unknown };
  const raw =
    typeof z4.toJSONSchema === "function"
      ? z4.toJSONSchema()
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      : (require("zod") as typeof import("zod")).toJSONSchema(schema, { io: "output" });
  return toGeminiSchema(raw);
}
