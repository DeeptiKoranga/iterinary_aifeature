# 03 · One-page AI PRD — deliverable #1 (15%)

Graded on: AI-first problem, honest build-vs-rules case, clear users.

## File
`prd.md` (current). Older drafts → `drafts/prd-YYYY-MM-DD.md`.

## Template (one page max — cut, don't shrink the font)

```
# <Feature name> — AI PRD            v<N> · <date> · owner: <role>
## Problem       who hurts, what hurts, why now
## Users         segment + job-to-be-done (one sentence each)
## Build vs rules  non-AI baseline · accuracy needed · cost of errors · why AI wins
## Approach      model + prompt/tooling, inputs → outputs, why this model
                 (cost & latency per call at expected volume)
## Success metric  metric · baseline (or "unknown, measure first") · target ·
                   guardrail · time window
## Risks         hallucination · latency · drift · prompt injection ·
                 PII & retention · fairness (who could it fail?) · fallback
## Out of scope
## Open questions · Assumptions to test · Recommended next step
```

## Rules
- Use `product-management:write-spec`, then cut to one page.
- No invented numbers; tag claims `[Evidence: …]` / `[Assumption]`.
- Model facts (price, latency, limits) come from `claude-api` / vendor docs, cited.

## Done when
- [ ] Every section filled; fits one page
- [ ] Metric line has all five parts
- [ ] Peer critique taken (see `02-discovery/pitch-feedback.md`)
