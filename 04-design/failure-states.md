# Failure states (draft v0, 2026-10-28)

Copy is a first draft; test it in at least one customer session.

| Failure | How we detect it | What the user sees (exact copy) | Fallback |
|---|---|---|---|
| Model unsure about an ingredient | Card marks it `unclear` | "⚠ Red powder: chilli or Kashmiri chilli? Check the reel at 0:14." | Link to the reel moment |
| Quantity not in the reel | `quantity: not shown` | "Amount not shown in the reel" | User decides; never a guessed number |
| Model wrong (user says so) | "Something's wrong" on a card | "Thanks, we've flagged this card. Here's the original reel." | Reel link; card goes to the team's fix list |
| No reel matches | Filters leave 0 cards | "Nothing in your saves fits all of that. Closest: **Paneer bhurji**, 25 min (not 20)." | Closest match + what differs |
| Request conflicts with hard filters | Parsed diet ≠ profile | "Your profile is veg. Show veg options, or turn it off just for today?" | Never overrides silently |
| Timeout / API down | Error or > 8 s | "Taking longer than usual. Here are your 3 most recently saved reels." | Recent saves, no AI |
| Card couldn't be made | Schema check failed twice | "We couldn't read this reel. Caption: …" | Caption + reel link |
| Off-topic or adversarial input | Parser returns no food intent | "I can help you pick from your saved cooking reels. Try: *'something quick and cheesy'*" | Sample prompts |
| Instruction hidden in a caption | Treated as data; adversarial golden cases | Nothing; the instruction is ignored | — |
| Input contains PII | Free text only; nothing stored beyond session IDs (C01…) | — | No names or numbers logged |

Every AI output carries: "AI-read from the reel, check the video if unsure."
