# AI for PMs Capstone (IIIT Hyderabad)

Course capstone: build a real AI feature for a real problem, evaluate it on a
golden dataset with human and LLM judges, take it to real customers, and
iterate. Source brief: `00-brief/` (AI for PMs: The Capstone Project, IIIT
Hyderabad).

This file is shared by a team of 4 through git and is self-contained. Don't
rely on anyone's personal `~/.claude/CLAUDE.md`. Put personal notes in
`CLAUDE.local.md` (gitignored).

## PM principles (apply to every artifact)

- **Evidence vs. assumption.** Tag claims `[Evidence: source]` or
  `[Assumption]`. Never invent user quotes, data, or numbers.
- **Challenge unnecessary AI.** First ask whether a rule, search, template, or
  plain UI solves the job. Recommend AI only when it beats that baseline.
- **Metrics before building.** State the success metric, baseline (or
  "unknown, measure first"), target, guardrail, and time window.
- **Minimal and secure.** Build the smallest thing that tests the hypothesis.
  Never weaken auth, input validation, secrets handling, PII protection, or
  accessibility for speed. Validate external input, including LLM output.
- **Push back briefly** when a step that matters is skipped, then follow the
  team's call.
- **Be concise; recommend rather than survey.** PM artifacts end with **Open
  questions**, **Assumptions to test**, and **Recommended next step**.

## Team

| Role (rotates weekly) | Owns | This week |
|---|---|---|
| PM lead | Scope, PRD, priorities | _TBD_ |
| Data & evals | Golden set, rubrics, judges | _TBD_ |
| Prompt & model ops | Prototype, fixes, runs | _TBD_ |
| Customer & UX | Interviews, failure states, copy | _TBD_ |

Everyone owns the whole project and must be able to explain any part of it.
Pull before working, commit artifacts back, and don't rewrite shared history.

## Current status

- Product idea: **not selected.** Do not propose, pick, or assume one unless
  asked. The team picks it. (The repo name `reels_aifeature` is not a
  decision.)
- Customer evidence: **none yet.**
- Code: **none.** Do not start implementation until the gates below are met.

## Hard rules for this project

1. **Never invent customer evidence.** No made-up quotes, users, session notes,
   counts, or survey results. Anything that isn't sourced is tagged
   `[Assumption]`. Verbatims are quoted exactly from session notes or
   recordings, never summarised from memory.
2. **Never fabricate golden-set inputs.** Inputs come from real language
   (reviews, support tickets, interviews, real messages). Synthetic or
   adversarial inputs are allowed only when labelled `source: synthetic` with
   the reason.
3. **The golden set is the scoreboard.** Version it (`v1`, `v2`, ...). Never edit
   a version to make a run look better; changes go in a new version with a
   changelog entry.
4. **The rubric and ship gate come before results.** Freeze rubric vN and the
   ship gate before the eval run that uses them. A rubric written after seeing
   the results doesn't count.
5. **An unverified judge is just another model.** Spot-check the LLM judge
   against human ratings before trusting its pass rate.
6. **Classmates and teammates are not customers.** Customer sessions are with
   real users from the target segment only.
7. **Protect participants.** Get consent before recording. Use anonymised IDs
   (`C01`–`C05`, ...). Never commit names, phone numbers, emails, or raw
   recordings. Keep secrets in `.env` (gitignored), never in code or prompts.

## Gates before coding

Implementation work in `07-implementation/` starts only when all of these hold:
- [ ] Problem selected by the team and passes the build-vs-rules test
- [ ] One-page AI PRD drafted (`03-prd/`)
- [ ] Success metric, baseline (or "unknown, measure first"), target,
      guardrail and time window stated
- [ ] First golden examples labelled (≥10; the milestone is 20 by the next session)
- [ ] Rubric v0 and ship gate drafted
- [ ] Plan written via `superpowers:brainstorming` → `superpowers:writing-plans`

The prototype is PM-quality engineering: LLM APIs, no-code tools or notebooks
are fine. It must run end to end on **real, messy inputs**. Throwaway demo code
can skip tests, and must say so. Logic the evals depend on (judge parsing,
scoring, gate checks) gets tests.

## Course requirements → where they live

| # | Deliverable (graded) | Requirement | Folder | Weight* |
|---|---|---|---|---|
| 1 | One-page AI PRD | Problem, users, build-vs-rules case, model approach, risks, success metric. **One page max.** | `03-prd/` | 15% |
| 2 | Golden dataset | **30–50** hand-labelled input→output pairs. Mix: happy paths, edge cases, adversarial. Each has the correct output **and why**. Versioned. | `05-evals/golden-set/` | 30% (with #3) |
| 3 | Eval framework | Human rubric (3–5 criteria with pass/fail anchors, **≥2 raters**, disagreements logged) + LLM judge (assertion tests + rubric prompts, judge spot-checked vs humans) + **ship gate** | `05-evals/rubric/`, `judge/`, `ship-gate.md` | |
| 4 | Eval results ×3 | **At least three** logged iterations: run → cluster failures → fix worst class → re-run → log delta | `05-evals/runs/`, `iteration-log.md` | 20% |
| 5 | Customer evidence | **≥5 real-user sessions**: watch, don't explain; verbatims; where they got stuck; what changed as a result | `06-customer-testing/` | 15% |
| 6 | Working prototype + final demo | End-to-end on real inputs; 10-min presentation; honest about limits | `07-implementation/` | 20% |

\*The weighting is indicative per the brief; confirm it in class.

## Folder map

```
00-brief/              Course brief PDF + notes on clarifications from class
01-research/           Raw sources (anonymised): reviews, tickets, interview notes; synthesis
02-discovery/          Problem candidates, build-vs-rules analysis, JTBD, opportunity tree, assumptions
03-prd/                The one-page AI PRD (+ drafts)
04-design/             User flow, failure-state UX (AI disclosure, uncertainty, fallback), copy
05-evals/
  golden-set/          golden-vN.csv + CHANGELOG.md
  rubric/              rubric-vN.md (criteria, pass/fail anchors)
  judge/               LLM judge prompts + assertion tests
  human-ratings/       Per-rater scores + disagreement log
  runs/                One folder per run: outputs, scores, failure clusters
  ship-gate.md         Minimum acceptable performance, frozen before run 1
  iteration-log.md     Every run, failure class, fix, delta (graded)
06-customer-testing/
  plan.md              Target segment, 5+ named-by-ID users, how reached, dates
  sessions/            C01.md ... one per session: verbatims, stuck points, observations
  findings.md          Counts + quoted verbatims → what changed
07-implementation/     Prototype code, prompts, config (.env gitignored)
```

## Golden-set schema

`golden-vN.csv` columns: `id, category (happy|edge|adversarial), input,
source (real: <where> | synthetic: <why>), expected_output, rationale,
added_in_version`.
Target a mix, for example ~50% happy, ~30% edge, ~20% adversarial (mirrors the
in-class 5/3/2 split). Confirm the final mix per problem.

## Eval loop (each iteration)

1. Run the full golden set through the current build. Record the model, prompt
   version and golden-set version.
2. Score with the LLM judge, then have humans rate a sample (prioritise the
   outputs that matter most and every judge-human disagreement).
3. Cluster the failures by *kind of wrong*.
4. Pick the single worst failure class and fix it (prompt, data, guardrail, or UX).
5. Re-run, log the delta in `iteration-log.md`, and check against the ship gate.

No gate, no launch. Track the pass rate per golden-set version, plus
precision and recall where they apply.

## AI feature checklist

Cover in the PRD and evals: the non-AI baseline it must beat; failure modes
(hallucination, latency, drift); cost and latency per call at expected volume
with the model choice justified (use `claude-api` for current model facts);
prompt-injection exposure; PII and retention; the fallback when the model fails.

## Milestones (Wed + Sat class calendar)

| When | Target |
|---|---|
| Kickoff | Team locked, problem picked, PRD skeleton |
| Next session | Prototype v0 running, golden set ≥20 pairs |
| Middle sessions | First full eval run, ship gate defined, failure analysis started |
| Later sessions | Customer sessions done, ≥2 improvement iterations logged |
| Final class | Demo + 10-min presentation + all six deliverables |

## Skill routing for this project

Plugins are declared in `.claude/settings.json`; Claude Code prompts each
teammate to install them. Use one primary skill per stage:

| Stage | Skill |
|---|---|
| Research synthesis | `product-management:synthesize-research` |
| JTBD / value prop | `pm-product-strategy:value-proposition` |
| Opportunities | `pm-product-discovery:opportunity-solution-tree` |
| Assumptions | `pm-product-discovery:identify-assumptions-new` → `:prioritize-assumptions` |
| PRD | `product-management:write-spec` (kept to one page) |
| Prototype plan | `superpowers:brainstorming` → `superpowers:writing-plans` |
| Code review | `code-review`; `pm-ai-shipping:ship-check` before real users |

If a skill isn't installed, do the step without it; don't block on it. Stage → folder:
research `01` · JTBD/opportunities/assumptions `02` · PRD (`write-spec`, kept
to one page) `03` · UX (`user-journey`) `04` · evals `05` · interview script
and summaries (`interview-script`, `summarize-interview`) `06` · prototype
(`brainstorming` → `writing-plans`) `07`.

## Data handling

Customer recordings, names, and contact details live in the team's restricted
shared Drive folder, not in git. Only anonymised notes (`C01`…) are committed.
Each teammate keeps their own API keys in `.env`.
