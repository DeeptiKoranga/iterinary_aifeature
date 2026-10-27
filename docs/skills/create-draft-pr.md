# create-draft-pr

Ship finished work on one issue as a draft PR. Push only on an explicit yes.

## Steps
1. Confirm the issue number. If on `main`, create the branch:
   `git switch -c <issue#>-short-slug` (pull `main` first). Workflow/docs/
   bootstrap PRs with no issue use `chore-<slug>` and skip `Closes #`.
2. `git fetch origin`, then run `python scripts/check_style.py` (diffs the whole
   branch against its merge-base with `origin/main`) and the relevant skill checks
   (`docs-sync` if files/skills moved; tests if eval logic changed). Fix
   failures before going on.
3. Commit in small logical commits. Imperative subject ≤ 72 chars. No AI
   attribution (no Claude co-author trailer, no "Generated with" line).
4. **Second opinion.** Run the `advisor` subagent (Opus) on the branch, plus
   `code-review` (low or medium) and `ponytail:ponytail-review` for code. Fix
   real findings; list the ones you skip and why. Advisor STOP → back to the user.
5. Draft the PR body from `.github/pull_request_template.md`:
   what/why, `Closes #<issue>`, how it was checked, deliverable touched,
   evidence/assumption notes, known limits.
6. **Stop.** Show the commit list, the second-opinion summary and the PR body.
   Ask: "Push and open the draft PR?"
7. Only on an explicit yes:
   `git push -u origin <branch>` then
   `gh pr create --draft --title "..." --body-file <tmp>`.
8. Report the PR link. Don't mark it ready or request reviewers unless asked.
