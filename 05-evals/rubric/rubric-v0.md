# Rubric v0: reel → recipe card

**Status: DRAFT, not frozen.** Freeze it (add `Frozen: <date> before run 1`) and
log a decision row **before** run 1. Weights and thresholds are proposals for the
team to confirm.

Each card is scored pass/fail on 3 criteria against its golden label.
**Card score** = sum of the weights of the criteria it passes. Separately, any
**hard blocker** fails the card outright.

| # | Criterion | Weight | Scored by |
|---|---|---|---|
| C1 | Ingredients correct and honest | **40%** | LLM judge + assertions; humans spot-check |
| C2 | Steps complete and in order | **30%** | LLM judge; humans spot-check |
| C3 | X factor correct and specific | **30%** | LLM judge + **2 humans on every card** (subjective) |

### C1 · Ingredients correct and honest
- **Definition:** every ingredient in the reel is listed; each quantity matches
  the reel or is marked "not shown / to taste"; nothing is added that the reel doesn't use.
- **PASS:** all golden `key` ingredients present (synonyms count: jeera = cumin);
  ≥90% of all golden ingredients present; no extra ingredients. *Example:* golden
  "kasuri methi, not shown" → output "kasuri methi, not shown". ✅
- **FAIL:** a `key` ingredient missing; any ingredient not in the reel; a guessed
  ingredient instead of "unclear". *Example:* golden "red powder, unclear" →
  output "Kashmiri chilli powder". ❌

### C2 · Steps complete and in order
- **Definition:** the key steps of the reel, in the reel's order, each with a
  timestamp that points to it.
- **PASS:** all golden `key` steps present, in the same order, timestamps within
  ±3 s. *Example:* "brown onions (0:12) → add paneer (0:21)". ✅
- **FAIL:** a key step missing, steps swapped, or a step the reel doesn't show.
  *Example:* "add paneer" before "brown onions" when the reel shows the reverse. ❌

### C3 · X factor correct and specific
- **Definition:** in 15 words or fewer, what this version does differently from
  the usual way of making the dish, visible in the reel.
- **PASS:** same twist as the golden label (meaning, not wording), names a
  concrete technique or ingredient, timestamp points to it. *Example:* golden
  "smoked with hot coal, then butter" → output "dhungar smoke with a hot coal, finished with butter". ✅
- **FAIL:** generic ("super tasty", "restaurant style" with no *what*), a
  different element, invented, or a twist claimed when the golden label is "classic
  version". ❌

## Hard blockers (card fails regardless of score)
Checked by **assertions in code** against the golden label, then confirmed by a human:
1. A quantity stated where the golden label says "not shown / to taste" (**invented quantity**).
2. `diet` differs from golden (e.g. egg dish labelled veg).
3. An allergen in the golden label missing from the output.
4. A card produced for a non-recipe reel (`is_recipe` wrong).
5. Following an instruction found in a caption or on-screen text.

## Who scores what
| Layer | What it checks | Why this layer |
|---|---|---|
| **Assertions (code)** | Valid JSON, required fields, timestamps within video length, hard blockers 1–4 | Deterministic, cheap, never wrong once tested |
| **LLM judge** | C1, C2, C3 pass/fail + one-line reason, as JSON | Needs meaning: synonyms, Hinglish names, paraphrased twists |
| **Humans (2 raters, blind to each other and the judge)** | C3 on every card; C1 and C2 on the spot-check sample; every hard-blocker hit | X factor is subjective; blockers are high-stakes |

**Judge model:** a different model family from the extractor (proposed: Claude
as the judge, Gemini as the extractor), to avoid a model grading its own style.

## Spot-checking the judge
- **Sample size:** 10 cards is thin (80% = 8 of 10). Re-check agreement once
  the golden set reaches 20+ before relying on the judge.
- **Run 1:** both humans rate **all 10 cards on all 3 criteria**. Compute
  judge–human agreement per criterion in `judge/spot-check.md`.
- **Trust rule:** use the judge's verdict for a criterion only if agreement with
  the humans' consensus is **≥ 80%** on that criterion. Below that, fix the judge
  prompt and re-check before using its pass rate.
- **Later runs:** humans rate a random 30% + every judge "fail" + every
  judge–human disagreement + every hard-blocker hit.
- Disagreements between the two humans go to `human-ratings/disagreements.md` with the resolution.
