/** Smoke-tests the two capabilities the pipeline needs, through the SDK. */
import { GoogleGenAI } from "@google/genai";
import fs from "node:fs";

for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2];
}

const model = process.argv[2] || process.env.GEMINI_MODEL || "gemini-3.8-flash";
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

console.log(`model: ${model}`);

const t0 = Date.now();
const plain = await ai.models.generateContent({
  model,
  contents: "Reply with exactly: ok",
});
console.log(`plain:      "${plain.text?.trim()}"  (${Date.now() - t0} ms)`);

const t1 = Date.now();
const structured = await ai.models.generateContent({
  model,
  contents: "Priya: i want trekking but nothing too hard, knee is recovering. also love local food",
  config: {
    responseMimeType: "application/json",
    responseSchema: {
      type: "object",
      properties: {
        interests: { type: "array", items: { type: "string" } },
        hard_constraints: { type: "array", items: { type: "string" } },
        budget_limit: { type: "number", nullable: true },
      },
      required: ["interests", "hard_constraints", "budget_limit"],
    },
  },
});
console.log(`structured: ${structured.text?.trim()}  (${Date.now() - t1} ms)`);

const t2 = Date.now();
const grounded = await ai.models.generateContent({
  model,
  contents: "Name one real attraction in Manali and its entry fee, with the source.",
  config: { tools: [{ googleSearch: {} }] },
});
const chunks = grounded.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
console.log(`grounded:   ${grounded.text?.trim().slice(0, 120).replace(/\n/g, " ")}  (${Date.now() - t2} ms)`);
console.log(`sources:    ${chunks.length}`);
for (const c of chunks.slice(0, 3)) console.log(`  - ${c.web?.title ?? "?"}`);
