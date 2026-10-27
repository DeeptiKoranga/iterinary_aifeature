# create-draft-pr

Ship finished work on one issue as a draft PR. Push only on an explicit yes.

## Steps
1. Confirm the issue number. If on `main`, create the branch:
   `git switch -c <issue#>-short-slug` (pull `main` first).
2. Run `python scripts/check_style.py` and the relevant skill checks
   (`docs-sync` if files/skills moved; tests if eval logic changed). Fix
   failures before going on.
3. Commit in small logical commits. Imperative subject ≤ 72 chars. No AI
   attribution (no Claude co-author trailer, no "Generated with" line).
4. **Second opinion.** Run `code-review` (low or medium) on the diff and
   `ponytail:ponytail-review`. Fix real findings; list the ones you skip and why.
5. Draft the PR body from `.github/pull_request_template.md`:
   what/why, `Closes #<issue>`, how it was checked, deliverable touched,
   evidence/assumption notes, known limits.
6. **Stop.** Show the commit list, the second-opinion summary and the PR body.
   Ask: "Push and open the draft PR?"
7. Only on an explicit yes:
   `git push -u origin <branch>` then
   `gh pr create --draft --title "..." --body-file <tmp>`.
8. Report the PR link. Don't mark it ready or request reviewers unless asked.
