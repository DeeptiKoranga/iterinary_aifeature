import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "./loadEnv";
import { parseChat } from "../../whatsapp/parser";
import { makePseudonymiser, encodeMessages } from "../pseudonymise";
import { validateExtraction } from "../extraction";
import {
  EXTRACTION_PROMPT_VERSION,
  EXTRACTION_SYSTEM_PROMPT,
  buildExtractionInput,
} from "../prompts/extraction.v1";
import { EXTRACTION_JSON_SCHEMA, type ExtractionResult } from "../../types/extraction";
import { handleAi } from "../../../proxy/ai";

loadEnvFile();

const HAS_KEY = Boolean(process.env["MAKE_EXTRACT_WEBHOOK_URL"] || process.env["GEMINI_API_KEY"]);
const RUNS = Number(process.env["GOLDEN_RUNS"] ?? 0);
/** Opt-in: each run is a live call that spends Make operations or quota. */
const ENABLED = HAS_KEY && RUNS > 0;
/** Pin a model so a comparison is meaningful. Without this the client walks
 *  its fallback chain and the result could come from any of them. */
const MODEL = process.env["GOLDEN_MODEL"];

const sample = readFileSync(
  fileURLToPath(new URL("../../whatsapp/__tests__/fixtures/sample-chat.txt", import.meta.url)),
  "utf8",
);

interface Run {
  result: ExtractionResult;
  byName: Map<string, ExtractionResult["profiles"][number]["items"]>;
}

/**
 * Task 1 quality gate.
 *
 * Runs the real model several times, because a local or hosted model that
 * only gets this right sometimes is not usable. Every assertion below comes
 * from the actual sample chat, so a failure means the extraction is wrong,
 * not that the test is strict.
 *
 * Runs only with GOLDEN_RUNS set (e.g. GOLDEN_RUNS=3) and either a Make
 * webhook or GEMINI_API_KEY. Goes through proxy/ai.ts, the route the app uses.
 */
describe.skipIf(!ENABLED)(`extraction golden set (${RUNS} runs)`, () => {
  const runs: Run[] = [];

  beforeAll(async () => {
    const chat = parseChat(sample);
    const pseudo = makePseudonymiser(chat.participants);
    const payload = {
      destination: "Mussoorie",
      participants: pseudo.placeholders(),
      messages: encodeMessages(
        chat.messages.map((m) => ({ i: m.i, author: m.author, text: m.text })),
        pseudo,
        chat.participants,
      ),
    };

    for (let i = 0; i < RUNS; i += 1) {
      // The app's own route: Make when MAKE_EXTRACT_WEBHOOK_URL is set, else Gemini.
      const res = await handleAi({
        task: "extract",
        promptVersion: EXTRACTION_PROMPT_VERSION,
        systemInstruction: EXTRACTION_SYSTEM_PROMPT,
        input: buildExtractionInput(payload),
        schema: EXTRACTION_JSON_SCHEMA,
        ...(MODEL ? { model: MODEL } : {}),
      });
      const body = (await res.json()) as { ok: boolean; via?: string; model?: string; result?: unknown; reason?: string };
      if (!body.ok) throw new Error(`Run ${i + 1} failed: ${body.reason}`);
      if (i === 0 && process.env["GOLDEN_REPORT"]) writeFileSync(process.env["GOLDEN_REPORT"] + ".model", String(body.model ?? body.via));

      const validated = validateExtraction(body.result, pseudo.placeholders(), payload.messages);
      if (!validated.ok) throw new Error(`Run ${i + 1} failed validation: ${validated.reason}`);

      const byName = new Map(
        validated.result.profiles.map((p) => [pseudo.decode(p.participant), p.items]),
      );
      runs.push({ result: validated.result, byName });
    }
  }, 240_000);

  const everyRun = (label: string, check: (run: Run) => boolean) =>
    it(label, () => {
      const failures = runs.map(check).filter((ok) => !ok).length;
      expect(`${failures} of ${runs.length} runs failed`).toBe(`0 of ${runs.length} runs failed`);
    });

  everyRun("finds all four participants", (r) => r.byName.size === 4);

  everyRun("marks Kiran's Friday work block as hard", (r) =>
    (r.byName.get("Kiran") ?? []).some(
      (i) => i.category === "availability" && i.strength === "hard" && /friday/i.test(JSON.stringify(i)),
    ),
  );

  /** The optimizer needs both ends of the block. A start with no end cannot
   *  protect anything — it is the most consequential constraint in the demo,
   *  so the assertion has to be specific rather than "mentions Friday". */
  everyRun("captures BOTH ends of the work block as structured times", (r) =>
    (r.byName.get("Kiran") ?? []).some(
      (i) =>
        i.category === "availability" &&
        Boolean(i.structured?.startTime) &&
        Boolean(i.structured?.endTime),
    ),
  );

  everyRun("marks Kiran's refusal of adventure as hard and personal", (r) =>
    (r.byName.get("Kiran") ?? []).some(
      (i) => i.strength === "hard" && i.scope === "person" && /adventur|zip/i.test(i.value),
    ),
  );

  everyRun("does not turn Kiran's refusal into a group ban", (r) =>
    !(r.result.profiles.flatMap((p) => p.items)).some(
      (i) => i.scope === "group" && i.strength === "hard" && /adventur|zip/i.test(i.value),
    ),
  );

  everyRun("marks Diksha's vegetarian requirement as hard", (r) =>
    (r.byName.get("Diksha") ?? []).some(
      (i) => i.category === "dietary" && i.strength === "hard" && /veg/i.test(i.value),
    ),
  );

  everyRun("records Vijay's adventure activity as a want, not a limit", (r) =>
    (r.byName.get("Vijay") ?? []).some(
      (i) => i.strength === "must_do" && /adventur/i.test(i.value),
    ),
  );

  everyRun("captures the ₹4,000 per-person budget", (r) =>
    r.result.groupSignals.budgetPerPersonInr === 4000 ||
    r.result.profiles.flatMap((p) => p.items).some((i) => i.structured?.amountInr === 4000),
  );

  everyRun("cites a real message index on every item", (r) =>
    r.result.profiles
      .flatMap((p) => p.items)
      .every((i) => i.evidence.messageIndex >= 0 && i.evidence.messageIndex <= 27),
  );

  everyRun("picks up places the group named", (r) =>
    ["kempty", "mall road", "george everest", "landour"].filter((p) =>
      r.result.mentionedPlaces.some((m) => m.toLowerCase().includes(p)),
    ).length >= 3,
  );

  it("reports what was extracted, for review", () => {
    const first = runs[0];
    if (!first) return;
    const lines: string[] = [];
    for (const [name, items] of first.byName) {
      lines.push(`${name}:`);
      for (const i of items) {
        lines.push(`  [${i.strength}/${i.scope}] ${i.category}: ${i.value}  (msg ${i.evidence.messageIndex})`);
      }
    }
    lines.push(`places: ${first.result.mentionedPlaces.join(", ")}`);
    lines.push(`conflicts: ${JSON.stringify(first.result.conflicts)}`);
    const report = lines.join("\n");
    const out = process.env["GOLDEN_REPORT"];
    if (out) writeFileSync(out, report + "\n\nRAW:\n" + JSON.stringify(first.result, null, 2));
    expect(first.byName.size).toBeGreaterThan(0);
  });
});

describe.skipIf(ENABLED)("extraction golden set", () => {
  it("is skipped until GOLDEN_RUNS and a key or webhook are set", () => {
    expect(ENABLED).toBe(false);
  });
});
