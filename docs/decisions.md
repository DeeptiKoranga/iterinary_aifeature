# Decision log

Every team decision that changes scope, approach, metrics, data, or process gets
a row. Newest at the bottom. Never delete or rewrite a row; reverse a decision
with a new row that says `Supersedes D-NNN`.

**When to add one:** problem picked, user segment chosen, model/tool chosen,
metric/target/gate set, rubric version frozen, golden-set version cut, a failure
class chosen to fix, something cut from scope, a customer finding that changed
the product.

| ID | Date | Decision | Options considered | Why (evidence or `[Assumption]`) | Decided by | Revisit when | Link |
|---|---|---|---|---|---|---|---|
| D-001 | 2026-10-27 | Use a skill-driven workflow: rules gate, skills index, GitHub epics/stories/tasks with role labels | Ad-hoc chat + shared doc; full CI automation | Team of 4 needs to split and review work; CI is overkill for a PM capstone `[Assumption]` | Gargi | Manual steps prove painful | `docs/rules.md` |
