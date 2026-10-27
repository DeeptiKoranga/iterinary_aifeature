# plan-to-issues

Turn an approved plan into GitHub epics, stories and tasks the team can assign.

## Inputs
- An approved plan (usually `docs/superpowers/plans/*.md`) or the user's list.
- Repo: resolve with `gh repo view --json nameWithOwner -q .nameWithOwner`;
  never hard-code it.

## Structure
- **Epic** = one graded deliverable (PRD, Golden set, Eval framework,
  Eval runs, Customer evidence, Prototype & demo) or a large plan section.
- **Story** = a user-visible or reviewer-visible outcome under an epic.
- **Task** = one PR's worth of work (≈ half a day or less).
- Labels: `epic` / `story` / `task`, plus one role label:
  `role:pm`, `role:evals`, `role:prompt-ops`, `role:ux`.
- Milestones = course milestones from `CLAUDE.md` (Kickoff, Next session,
  Middle sessions, Later sessions, Final class).

## Steps
1. Read the plan. Draft the full tree as a markdown table:
   `type | title | parent | role | milestone | acceptance criteria`.
   Every task has testable acceptance criteria and names its folder.
   Epic acceptance criteria = the "Done when" list in that folder's `README.md`.
2. **Stop.** Show the table. Ask for edits. Do nothing on GitHub yet.
3. On an explicit yes, check what already exists so nothing is duplicated:
   `gh label list`, `gh api repos/{owner}/{repo}/milestones`, `gh issue list --state all`.
4. Create missing labels/milestones (ask once more if any are missing):
   `gh label create task --color 0E8A16` etc.;
   `gh api repos/{owner}/{repo}/milestones -f title="Kickoff"`.
5. Create issues top-down using the templates in `.github/ISSUE_TEMPLATE/`:
   `gh issue create --title "..." --label epic,role:pm --milestone "Kickoff" --body-file <tmp>`.
   Put `Parent: #<n>` in each child's body, and add a task list of children
   to the parent (`gh issue edit <n> --body-file <tmp>`).
6. Leave issues **unassigned**. Teammates self-assign
   (`gh issue edit <n> --add-assignee @me`).
7. Report: links to each epic, count per role, anything skipped.

## Don'ts
- Don't invent customer evidence or numbers inside issue text; tag `[Assumption]`.
- Don't create issues for work the plan doesn't contain.
