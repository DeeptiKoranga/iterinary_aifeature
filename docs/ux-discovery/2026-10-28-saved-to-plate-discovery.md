# UX Discovery Document: Saved to Plate
**Date:** 2026-10-28 · **Status:** Draft for team review · **Feeds:** `03-prd/prd.md`, `04-design/`, `05-evals/`

## 1. Problem brief
- **Problem:** deciding what to cook from saved reels means rewatching reel after
  reel, so people repeat familiar dishes instead of cooking something new.
- **Affected users:** home cooks who save cooking reels.
- **Current alternatives:** Saved tab, Instagram collections, Google/YouTube search, reel-to-recipe apps (one reel at a time).
- **Why they fail:** no search by mood, time or kitchen; search loses the twist; import apps don't help choose *across* saves.
- **Scope:** new product (prototype for the capstone).

## 2. Persona (one; behavioural, no demographics)
### The Saver-Cook · Primary
- **Role & context:** cooks at home a few times a week; saves cooking reels whenever one does something different.
- **Behaviour:** saves often, cooks from saves rarely; when deciding, scrolls and rewatches.
- **Goals:** functional: pick something new that fits right now · emotional: excited, not overwhelmed · social: proud to serve something different.
- **Frustrations:** can't remember what each reel was; reels don't say time or equipment upfront; quantities often missing.
- **Workarounds:** rewatch; screenshot; search the dish name; cook the usual.
- **Context of use:** at home, on a phone, just before cooking, short on time.
- **Quote:** *to be captured verbatim in session C01–C05; none invented.*
- **Evidence basis:** core need validated by the team's users (source to be recorded); emotional and social goals to confirm in sessions.

## 3. Jobs to be done
**Primary:** When I'm about to cook and want something different from my usual
dishes, I want to quickly pick one of my saved reels that fits my mood, time and
kitchen, so I can cook something new with the twist that made me save it.

| Stage | User action | Pain today | Our opportunity |
|---|---|---|---|
| Define | "What should I make?" | Vague craving, no starting point | Sample prompts; natural request |
| Locate | Scroll Saved tab | Rewatching each reel | Search own saves by mood, time, kitchen |
| Confirm | Check time, ingredients, equipment | Must watch to know | Card shows time, diet, equipment upfront |
| Prepare | Get ingredients | Unknown what's missing | Have/need toggle → Instamart cart |
| Execute | Cook along | Pause and rewind a fast reel | Steps linked to reel timestamps |
| Conclude | Done; next time? | Same dishes repeat | "Cooked it" hides it; variety next time |

**Competing solutions**
| Solution | Strength | Weakness | Switching cost |
|---|---|---|---|
| Saved tab / collections | Already there | Can't filter; must rewatch | None |
| Google / YouTube search | Huge choice | Loses the creator's twist | None |
| ChatGPT / Gemini directly | Instant recipe | Generic, may invent; not *your* saves | None |
| Reel-to-recipe apps (Wecipe, Pluck…) | Extract one reel well | One at a time; don't help choose; US-focused | Re-import saves |

Importance and satisfaction scores: rate with users in sessions (not guessed here).

## 4. Journey: current vs desired
```mermaid
journey
  title Deciding what to cook tonight
  section Today
    Craving something new: 3: Saver-Cook
    Scroll saved reels: 2: Saver-Cook
    Rewatch reels to check time and ingredients: 1: Saver-Cook
    Give up and cook the usual: 2: Saver-Cook
  section With Saved to Plate
    Say "quick and cheesy": 4: Saver-Cook
    See 3 of my reels with their twist: 5: Saver-Cook
    Missing items to cart: 4: Saver-Cook
    Cook along with reel moments: 5: Saver-Cook
```
(Scores are illustrative, to be replaced with session observations.)

## 5. Success metrics
Primary: users pick a dish in < 1 min and say they'd cook it (baseline measured in
session). Quality: rubric gate + 0 hard blockers (`05-evals/ship-gate.md`).
Session telemetry: time to pick, chips edited, cards opened, "Is this why you saved it?" answer.

## 6. Design principles
1. **Never invent.** *Because* a wrong quantity ruins the dish and trust. *Means* "not shown" and "unclear" labels. *Means NOT* filling gaps with a standard recipe silently.
2. **Your saves only.** *Because* the value is the twist you chose. *Means* recommend only from the library. *Means NOT* AI-generated dishes.
3. **Safety rules are code.** *Because* diet and allergy errors cause harm. *Means* hard filters outside the model. *Means NOT* trusting the model to respect them.
4. **Show what the AI understood.** *Because* "running late" is a guess. *Means* editable chips. *Means NOT* hidden inferences.
5. **The twist up front.** *Because* it's why they saved it. *Means* the X factor on every card. *Means NOT* a plain dish name.

## 7. Assumptions & risks
- **Team-validated, source not yet recorded:** people want to cook something new and use reels for ideas. Becomes Evidence once who/when is noted in `01-research/`.
- **To validate:** participants can share 10–15 reels · Gemini reads Hinglish and silent reels well enough · users trust "not shown" labels · the X factor matches why they saved it.

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Invented quantities | Med | High | Labels, hard blocker, golden edge cases |
| Wrong diet/allergen | Low–Med | Critical | Hard blocker, human check on every card |
| 1 frame/s misses fast steps | Med | Med | Edge cases; test higher frame rate |
| Instagram builds this | Low (15 days) | Low for capstone | Note in PRD |

## 8. Constraints
15 days · Gemini API · no Instagram API (reels downloaded by the team) · Instamart mocked · no videos in git · consent + anonymised IDs.

## 9. Validation plan (ux-validate, for each of the 5 sessions)
1. Baseline: user picks a dish from their own Saved tab while we time it (don't help).
2. App: same task with their reels already loaded; time it; watch, don't explain.
3. Ask: "Is this why you saved it?" per card; "Would you cook this?"
4. Record verbatims exactly, plus stuck points → `06-customer-testing/sessions/C0N.md`.
Checklist before each release: serves the Saver-Cook? closes the Locate/Confirm pains? principles 1–5 hold? metrics measurable?

## 10. Next steps
- [ ] Team approves problem statement → log D-002
- [ ] Fill golden slots G01–G10 with real reels; two labellers each
- [ ] Freeze rubric v0 + ship gate → decision row
- [ ] Run v0 on 5 reels; pick the Gemini model
