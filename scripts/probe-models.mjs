import { GoogleGenAI } from "@google/genai";
import fs from "node:fs";
for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2];
}
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const models = process.argv.slice(2);
for (const model of models) {
  const t = Date.now();
  try {
    const r = await Promise.race([
      ai.models.generateContent({ model, contents: "Reply with exactly: ok" }),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout>60s")), 60000)),
    ]);
    console.log(`${model.padEnd(28)} OK    ${String(Date.now() - t).padStart(6)} ms   "${r.text?.trim().slice(0,20)}"`);
  } catch (e) {
    const msg = String(e.message || e).replace(/\s+/g, " ").slice(0, 90);
    console.log(`${model.padEnd(28)} FAIL  ${String(Date.now() - t).padStart(6)} ms   ${msg}`);
  }
}
