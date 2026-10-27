# docs-sync

Keep the docs true to the repo. Run before a PR or after moving files/skills.

## Checks
1. **Skills**: every `docs/skills/<name>.md` (except `index.md`) has a row in
   `docs/skills/index.md` and a wrapper at `.claude/skills/<name>/SKILL.md`,
   and vice versa.
2. **Folder map** in `CLAUDE.md` matches the real top-level folders.
3. **Current status** and **Gates before coding** checkboxes in `CLAUDE.md`
   match reality (e.g. PRD exists in `03-prd/` → tick it). Ask before ticking.
4. **Golden set**: each `golden-vN.csv` has a `CHANGELOG.md` entry; columns
   match the schema in `CLAUDE.md`.
5. **Log**: any change to `docs/rules.md`, `docs/skills/`, or
   `scripts/check_style.py` in this branch has a `docs/log.md` line.

## Steps
1. Run the checks (`git diff --name-only origin/main...` shows what changed).
2. Report mismatches as a list with the proposed fix.
3. **Stop.** Apply fixes only on go-ahead, as their own commit.
