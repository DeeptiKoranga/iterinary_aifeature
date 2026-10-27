# create-handoff

Leave work so any teammate (or a fresh session) can pick it up cold.

## Steps
1. Gather: current branch, `git status`, unpushed commits, linked issue, open PR.
2. Write `docs/handoffs/YYYY-MM-DD-<name-or-role>-<issue#>.md`:
   - **Goal**: issue link and its acceptance criteria.
   - **Done**: what's finished, with commits/PR links.
   - **In progress**: exactly where it stopped, file:line if useful.
   - **Next step**: the single next action.
   - **Open questions / blockers**, and who can answer them.
   - **Gotchas**: anything surprising learned.
   No PII, no keys, no invented evidence.
3. **Stop.** Show the handoff. Ask whether to commit it (and whether to push).
4. On yes, commit it on the current branch. Push only if asked.
