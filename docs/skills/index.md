# Skills index (the only trigger table)

When a row's trigger matches, use that skill. Add or change a row whenever a
skill changes, and log it in `docs/log.md`. Project skills live in
`docs/skills/<name>.md`; `.claude/skills/<name>/SKILL.md` only points there.

Phases: **scope → write → validate → ship → review → resolve** (plus *any*).

| Phase | Skill | Fires when | File |
|---|---|---|---|
| scope | `superpowers:brainstorming` | any new feature, implementation, or workflow change | plugin |
| scope | `superpowers:writing-plans` | a design is approved | plugin |
| scope | `plan-to-issues` | a plan is approved and needs splitting into GitHub epics/stories/tasks | `plan-to-issues.md` |
| scope | `product-management:synthesize-research` | turning raw research in `01-research/` into findings | plugin |
| scope | `pm-product-strategy:value-proposition` | JTBD / value prop in `02-discovery/` | plugin |
| scope | `pm-product-discovery:opportunity-solution-tree` | mapping opportunities | plugin |
| scope | `pm-product-discovery:identify-assumptions-new` → `:prioritize-assumptions` | listing and ranking assumptions | plugin |
| scope | `product-management:write-spec` | the PRD in `03-prd/` (one page max) | plugin |
| scope | `pm-product-discovery:interview-script` | preparing a customer session script (`06-customer-testing/script.md`) | plugin |
| scope | `pm-product-discovery:summarize-interview` | turning session notes into `sessions/C0N.md` / `findings.md` | plugin |
| write | `ponytail:ponytail` | writing or changing any code, prompt, or script (always the `ponytail:` plugin, not `alon-skills:ponytail`) | plugin |
| write | `advisor` subagent (Opus) | before locking an implementation approach, and before declaring a task done or opening a PR | `.claude/agents/advisor.md` |
| write | `superpowers:test-driven-development` | eval-critical logic (judge parsing, scoring, gate checks) | plugin |
| write | `superpowers:systematic-debugging` | any bug or failing test | plugin |
| validate | `docs-sync` | before a PR, or when files/skills/deliverables moved | `docs-sync.md` |
| validate | `scripts/check_style.py` | before every commit | script |
| ship | `create-draft-pr` | work on an issue is done and ready to share | `create-draft-pr.md` |
| ship | `pm-ai-shipping:ship-check` | before real users touch the prototype | plugin |
| review | `review-pr` | reviewing a teammate's PR | `review-pr.md` |
| review | `code-review` | correctness pass on a code diff (inside `create-draft-pr` / `review-pr`) | built-in |
| review | `ponytail:ponytail-review` | second opinion on over-engineering | plugin |
| resolve | `address-review` | a PR you own has review comments | `address-review.md` |
| any | `create-handoff` | ending a session with work in progress | `create-handoff.md` |
| any | decision log | the team decides anything that changes scope, data, metrics or process | `../decisions.md` |
