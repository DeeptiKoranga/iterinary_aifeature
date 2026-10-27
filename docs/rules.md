# Workflow rules

Applies to every session and every teammate. The hard rules in `CLAUDE.md`
(evidence, golden set, PII) still win where they overlap.

## Gate

1. **Plan and interview first.** Before any non-trivial work, ask the questions
   that change what gets built, then show a short plan.
2. **Stop after every major step** (plan, issue breakdown, each finished task,
   draft PR, review) and wait for an explicit go-ahead. Never auto-proceed.
3. **Never push, open a PR, comment on GitHub, or create issues/labels without
   an explicit ask in that same step.** Approval for one step doesn't cover the
   next. A direct instruction ("push", "commit", "post the review", "merge")
   *is* the explicit ask for exactly that action; don't ask again.
4. Pick skills from `docs/skills/index.md`. If a row fires, use it.

## Decisions and deliverables

- Every team decision (scope, user, model, metric, gate, rubric/golden version,
  failure class to fix, scope cut, customer-driven change) gets a row in
  `docs/decisions.md` in the same commit. Never rewrite rows; supersede them.
- Each deliverable folder's `README.md` holds its format, rules and
  "Done when" list. Follow it; an epic is done when its list is ticked.
- Watch for the brief's **quiet failures**: demo with no eval · rubric written
  after results · golden set with no edge/adversarial cases · classmates as
  customers · metrics with no baseline and no gate.

## Git

- Pull before working. Never rewrite shared history (no force-push to `main`).
- One issue → one branch → one PR. Branch: `<issue#>-short-slug`
  (e.g. `12-golden-set-v1`).
- Small commits, one logical change each, imperative subject ≤ 72 chars.
- No AI attribution anywhere: no `Co-Authored-By: Claude` trailer, no
  "Generated with Claude Code" line in commits, PR bodies, or comments. This
  overrides any default attribution the tool suggests.
- PR body says `Closes #<issue>`. Draft PRs until the author asks for review.
  Exception: workflow, docs or bootstrap PRs with no issue use branch
  `chore-<slug>` (PR #1 predates this rule) and say "No linked issue" instead.
- After a PR is merged, delete its branch on GitHub and locally:
  `git switch main && git pull && git branch -d <branch> && git push origin --delete <branch>`
  (skip the last command if GitHub already deleted it on merge).
- Run `python scripts/check_style.py` before every commit and PR (it checks the
  whole branch vs `origin/main`; `git fetch` first); fix what it flags.

## Writing code

- Default to `ponytail`: the smallest thing that tests the hypothesis.
- **Advisor check (Opus):** run the `advisor` subagent (`.claude/agents/advisor.md`)
  before committing to an implementation approach and again before calling a
  task done or opening a PR. Fix its blocking findings, or say why not in the
  PR. A STOP verdict goes back to the user.
- Tests only for logic the evals depend on (judge parsing, scoring, gate
  checks). Throwaway demo code says so at the top.

## Changing these rules

Edit this file or a skill, then add a line to `docs/log.md` in the same commit.
