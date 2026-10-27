# 06 · Customer testing — deliverable #5 (15%)

Graded on: 5+ real users, verbatims, visible changes from feedback.

## Files
- `plan.md` — segment, 5+ users by ID, how reached, dates (2 booked before next session).
- `script.md` — tasks to give the user. **Watch, don't explain.**
- `sessions/C0N.md` — one per session, template:

```
# C0N · YYYY-MM-DD · facilitator: <role> · note-taker: <role>
Segment fit: <why this person is in the target segment>
Consent: recorded yes/no (recording stays in the shared Drive, not git)
Build version: <commit or prompt version>
## Tasks given
## Verbatims        "exact words" — task/step — timestamp
## Stuck points     where · what they tried · how long
## Model failures seen
## Observations     what we saw (not what we think it means)
```

- `findings.md` — counts across sessions (e.g. "3/5 stuck at X") + quoted
  verbatims → **what we changed** (link the commit/PR and the decision ID).

## Rules
- Real users from the target segment only. Classmates and teammates don't count.
- Consent before recording. IDs only (`C01`…). No names, phones, emails.
- Verbatims quoted exactly from notes/recordings, never from memory.

## Done when
- [ ] ≥5 sessions with notes in `sessions/`
- [ ] `findings.md` has counts, verbatims, and at least one change made because of them
