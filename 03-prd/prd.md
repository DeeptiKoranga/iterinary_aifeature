# Saved to Plate: AI PRD            v0 · 2026-10-28 · owner: PM lead (TBD)

**Summary:** Turn a cook's own saved reels into a "what can I make now" picker.
AI reads each reel (ingredients, steps, the X factor) and understands a casual
request; code enforces diet and allergy filters. **Recommendation: proceed with
validation**: build v0 and test it on the golden set and with 5 real users.

## Problem
Home cooks who save cooking reels struggle to decide what to cook because their
saves can't be searched by mood, time or kitchen, so they rewatch reel after
reel or repeat familiar dishes. Searching the dish elsewhere loses the
creator's twist, the reason they saved it. [Assumption: team user validation, source not yet recorded;
Evidence: 5 reel-to-recipe apps found, one priced at $7–12/month: `01-research/secondary-research-saved-recipe-reels.md`]

## Users
- **Segment:** people who save cooking reels and cook at home a few times a week.
- **JTBD:** When I want to cook something new, I want to pick a saved reel that
  fits my mood, time and kitchen, so I can cook it with its twist without rewatching reels.

## Build vs rules
Baseline: Saved tab + search, or hand-tagging each reel and filtering. It fails
because tagging 50 reels is the effort we remove, and search loses the twist.
AI is needed to **read reels** (Hinglish voice, on-screen text, silent visuals)
and **parse casual requests**. Hard filters, time limits and "don't repeat" are
plain code. Accuracy: ingredients ≥90%, steps complete and in order, **zero**
invented quantities and wrong diet/allergen labels (error cost: ruined dish →
broken trust → health/religious harm). Detail: `02-discovery/problem-statement.md`.

## Approach
- **Offline:** reel video → Gemini (video + audio) → card JSON: dish, X factor
  (+timestamp), ingredients (qty or "not shown", source label), steps
  (+timestamps), time, spice, diet, allergens, equipment. Validated against a schema.
- **Online:** text or voice request → Gemini → fields (shown as editable chips) →
  code applies hard filters → Gemini ranks the remaining cards → top 3 with
  "why it fits" → recipe view, Instamart cart (mock), "cooked it".
- **Model:** Gemini Flash. Reads video + audio together; ~100 tokens/s of video
  at default (low) resolution + 32/s of audio, 1 frame/s ([docs](https://ai.google.dev/gemini-api/docs/video-understanding)).
  A 60 s reel ≈ 8k input tokens ≈ **≤ $0.01 per reel** at $0.30–0.75/M input
  ([pricing](https://ai.google.dev/gemini-api/docs/pricing)); 60 reels × 3 runs ≈ a few dollars.
  Ranking: one call per request over ≤100 short cards, a few seconds. Instagram
  URLs aren't accepted, so the team downloads the reels. Pick 2.5 Flash vs 3.6 Flash on 5 reels in run 0.

## Success metric
| Metric | Baseline | Target | Guardrail | Window |
|---|---|---|---|---|
| Users who pick a dish in < 1 min and say they'd cook it | Unknown: time users picking from their own Saved tab, first part of each session | Set after baseline (draft: ≥ 4 of 5 users) | Golden set: 0 hard blockers; rubric gate met | Sessions, days 10–13 |

## Risks
- **Hallucination:** invented quantities or ingredients → "not shown / unclear" labels, schema checks, hard blocker.
- **Wrong diet/allergen:** breaks the hard filters → hard blocker, human-rated on every card.
- **Fast cuts at 1 frame/s:** missed steps → edge cases in the golden set; test higher frame rate.
- **Prompt injection:** reel captions and on-screen text treated as data, never instructions; adversarial cases in the golden set.
- **Latency/drift:** cards made offline; model version pinned per run.
- **PII:** participants' reel links stored under C01…; no videos in git; creators credited.
- **Fairness:** Hinglish, regional-language and silent reels may fail more often → track pass rate per type.
- **Fallback:** model fails → show the reel's own caption + link; no match → closest option + what differs.

## Out of scope
Ordering food, AI-invented recipes, nutrition advice, live Instagram integration, hosting videos, meal planning.

## Open questions · Assumptions to test · Recommended next step
- Open: source of the user validation; final rubric weights; the 1-minute target.
- Test: Gemini reads Hinglish and silent reels well enough to pass the gate; users trust the "not shown" labels.
- Next: label 10 golden reels, freeze rubric v0 + ship gate, run v0 on 5 reels.
