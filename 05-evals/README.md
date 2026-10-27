# 05 · Evals — deliverables #2, #3, #4 (30% + 20%)

Graded on: real golden set, working rubric + LLM judge, defensible ship gate,
three or more logged improvement cycles driven by failures.

Order matters: **golden set → rubric + ship gate (frozen) → run → iterate.**
A rubric or gate written after seeing results doesn't count.

## #2 Golden set — `golden-set/`
- `golden-vN.csv` columns:
  `id, category, input, source, expected_output, rationale, added_in_version`
  - `category`: `happy | edge | adversarial` (aim ~50/30/20; first 10 = 5/3/2)
  - `source`: `real: <where>` or `synthetic: <why>`
  - `rationale`: why the expected output is correct
- 30–50 rows by the end; 20 by the next session.
- `CHANGELOG.md`: `vN · date · rows added/changed/removed · why`.
- **Never edit a released version.** Copy to vN+1 and log it
  (`scripts/check_style.py` flags in-place edits).

## #3 Eval framework
- `rubric/rubric-vN.md` — 3–5 criteria (e.g. accuracy, groundedness, tone,
  safety, task success). Per criterion: definition · **pass anchor** · **fail
  anchor** (concrete examples, not vibes) · who scores it (human / LLM / both).
  Header: `Frozen: <date> before run <N>`.
- `human-ratings/`
  - `run-NN-<rater-id>.csv`: `golden_id, criterion, pass|fail, note` — ≥2 raters.
  - `disagreements.md`: `run · golden_id · criterion · rater A · rater B · resolution`.
- `judge/`
  - `assertions.*` — deterministic checks (format, banned content, required fields). Tested.
  - `judge-prompt-vN.md` — rubric prompt; output must be parseable (JSON); parser tested.
  - `spot-check.md` — per run: sample size, judge-vs-human agreement %, where they
    disagree. **Don't trust the judge's pass rate until this exists.**
- `ship-gate.md` — frozen before run 1.

## #4 Eval runs — `runs/` + `iteration-log.md`
- One folder per run: `runs/run-NN-YYYY-MM-DD/`
  - `config.md` — model, prompt version, golden-set version, rubric version
  - `outputs.csv` — `golden_id, output, latency_ms, cost`
  - `scores.csv` — `golden_id, criterion, judge, human_a, human_b`
  - `failures.md` — failures clustered by *kind of wrong* · count per cluster ·
    the single worst class picked and why
- `iteration-log.md` — one row per run (≥3). Never rewrite rows.
- Each run loop: run all → judge → humans rate a sample (priority: high-stakes
  outputs + every judge-human disagreement) → cluster → fix worst class
  (prompt / data / guardrail / UX) → re-run → log delta → check gate.
- Track pass rate per golden-set version; precision/recall where they apply.

## Done when
- [ ] Golden set 30–50 rows, all three categories, sources real or labelled synthetic
- [ ] Rubric frozen; ≥2 raters; disagreements logged
- [ ] Judge spot-checked against humans
- [ ] Ship gate frozen before run 1
- [ ] ≥3 runs logged with failure clusters and deltas
