# 04 · Design — flow and failure states

Feeds deliverables #5 and #6. Brief slide 11.

## Files
- `user-flow.md` — happy path step by step, input → AI → output → user action.
- `failure-states.md` — one row per failure:

| Failure | How we detect it | What the user sees (exact copy) | Fallback |
|---|---|---|---|
| Model unsure / low confidence | | | |
| Model wrong (user says so) | | | |
| Timeout / API down | | | |
| Off-topic or adversarial input | | | |
| Input contains PII | | | |

## Rules (non-negotiable)
- **Disclose it's AI** on every AI output.
- **Show uncertainty honestly**; never fake confidence.
- **Graceful fallback** for every row: a human, a rule, or a clear "can't help".
- Accessibility basics: readable contrast, works without color alone.

## Done when
- [ ] Every failure row has copy and a fallback
- [ ] Copy tested in at least one customer session
