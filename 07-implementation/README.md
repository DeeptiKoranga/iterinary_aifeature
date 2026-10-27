# 07 · Prototype + final demo — deliverable #6 (20%)

Graded on: working feature, clear story, honest about limits.
**Don't start code until the gates in `CLAUDE.md` are ticked.**

## Prototype
- PM-quality: LLM APIs, notebooks or no-code are fine.
- Runs end to end on **real, messy inputs**.
- Prompts versioned (`prompts/prompt-vN.md`) so runs can name them.
- Keys in `.env` only; `.env.example` lists the variable names.
- Validate LLM output before showing or using it.
- Tests for eval-critical logic only; throwaway code says so at the top.
- Run `pm-ai-shipping:ship-check` before real users touch it.

## Final demo — `demo/`
- `presentation-outline.md` — 10 minutes:
  1. Problem + users (who hurts, why now) — 1 min
  2. Why AI, not rules — 1 min
  3. Live demo on real inputs, including one failure — 3 min
  4. Evals: golden set, rubric, judge spot-check, ship gate — 2 min
  5. Iterations: failure classes fixed, deltas — 1.5 min
  6. Customer evidence: counts + verbatims + what changed — 1 min
  7. Honest limits + next step — 0.5 min
- `demo-script.md` — exact inputs to run, and a backup recording plan if the API fails.

## Done when
- [ ] Runs end to end on real inputs
- [ ] Outline rehearsed within 10 minutes
- [ ] Limits slide names where the model still fails
