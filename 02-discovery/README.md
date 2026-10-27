# 02 · Discovery — problem, build-vs-rules, pitch

Feeds deliverable #1 (PRD). Brief slides 7, 15, 16, 18.

## Files and format

### `problem-candidates.md`
One block per member pitch (60-second pitch, then vote):
`Problem · who hurts · rules-test result (pass/fail + why) · error tolerance · votes`.

### `problem-statement.md` — one line, then the case
- **One line:** *who hurts, what hurts, why now.*
- **User + job-to-be-done:** one sentence each.
- **Build-vs-rules case:** what accuracy is needed · what an error costs ·
  the non-AI baseline (rule / search / template / plain UI) · why AI beats it.
  If a rules engine solves it, pick again.
- **Reachability:** how we reach 5+ real users this month.

### `pitch-feedback.md`
Per pitch round: `date · team we paired with · risk raised · suggestion · what we'll do`.
Quote critiques as given.

## Rules
- Target users you can actually reach this month.
- Tag every claim `[Evidence: source]` or `[Assumption]`.
- Log the problem choice in `docs/decisions.md`.

## Done when
- [ ] Problem statement written and team-approved (decision logged)
- [ ] Build-vs-rules case names a concrete non-AI baseline
- [ ] Pitch feedback recorded
