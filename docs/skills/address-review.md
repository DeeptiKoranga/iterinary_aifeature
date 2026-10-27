# address-review

Work through review comments on a PR you own.

## Steps
1. Fetch comments:
   `gh pr view <n> --comments` and
   `gh api repos/{owner}/{repo}/pulls/<n>/comments` (inline ones).
2. List each comment as: `who · file:line · ask · plan (fix | push back | question)`.
   Use `superpowers:receiving-code-review`: verify each claim before agreeing;
   push back with reasons when a comment is wrong.
3. **Stop.** Show the list. Ask for go-ahead.
4. Fix one comment per commit where practical (`address review: <what>`).
   Run `python scripts/check_style.py` after.
5. **Stop.** Show the commits and draft replies. Ask: "Push and post replies?"
6. Only on an explicit yes: `git push`, then reply per comment
   (`gh api ... /comments/<id>/replies -f body=...` or `gh pr comment <n>`).
   Don't resolve threads for the reviewer.
