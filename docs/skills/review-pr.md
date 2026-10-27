# review-pr

Review a teammate's PR for correctness and this project's hard rules.

## Steps
1. Get the PR: `gh pr view <n>` and `gh pr diff <n>`. Read the linked issue's
   acceptance criteria (chore PRs say "No linked issue"; that's allowed). Check out the branch (`gh pr checkout <n>`),
   `git fetch origin`, and run `python scripts/check_style.py`.
2. Check, in this order:
   - **Hard rules** (`CLAUDE.md`): invented quotes/users/numbers; untagged
     claims; golden-set version edited in place instead of a new version +
     CHANGELOG; rubric or ship gate changed after a run; names, emails, phones,
     recordings or keys committed.
   - **Quiet failures** (`docs/rules.md`) and the folder `README.md` "Done when"
     list for the deliverable touched.
   - **Decisions**: any decision in the PR has a row in `docs/decisions.md`.
   - **Acceptance criteria** met, and the PR stays inside its issue.
   - **Correctness**: run `code-review` on the diff for code changes.
   - **Simplicity**: `ponytail:ponytail-review` for code changes.
   - **Docs**: index/folder map still true (`docs-sync` checks).
3. Write findings as `file:line — problem — suggested fix`, marked
   **blocking** or **nit**. No findings → say so plainly.
4. **Stop.** Show the review to the user. Ask whether to post it.
5. Only on an explicit yes:
   `gh pr review <n> --comment --body-file <tmp>` (or `--request-changes` /
   `--approve` if the user says which). Never merge.
