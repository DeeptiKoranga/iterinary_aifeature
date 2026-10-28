# Product Strategy Canvas: Saved to Plate (working title)

**Date:** 2026-10-28 · **Status:** draft for team review · **Feeds:** `03-prd/`

The concept: the user's saved cooking reels become a library of recipe cards,
each with the dish's twist. The user types a mood ("something cheesy, 20 min,
medium spicy") and gets 3 reels from their own saves. Tapping one shows ingredients, an
Instamart cart for missing items, and steps linked to the reel.

Evidence for the core hypothesis (people want to cook something new and use
Instagram/TikTok reels as their source): team's user validation
[Assumption: team validation, source not yet recorded; **record who/when in
`01-research/`** to make this Evidence];
market signal from reel-to-recipe apps
[Evidence: `01-research/secondary-research-saved-recipe-reels.md`].

## 1. Vision
**Turn the reels you saved into something new for dinner tonight, with the
creator's twist, without rewatching reel after reel.**
Values: be honest about what the reel shows (never invent), credit creators,
respect the user's time.

## 2. Market segments (defined by problem)
| Segment | Job to be done | Priority |
|---|---|---|
| **Variety-seeking home cooks who save cooking reels** | When I'm deciding what to cook, I want something new that fits my mood, time and kitchen, so I don't repeat the same dishes or spend ages scrolling | **First** |
| Time-pressed cooks | When I have 20 minutes, I want a dish I can actually finish, from ideas I already liked | Served by the same product |
| Household cooks planning for family | Plan the week's meals | Later, not in scope |

**Why first:** they already save reels (the input exists), the decision moment
happens often, and the team can reach them for 5 sessions.

## 3. Relative costs
**Unique value, not lowest cost.** Reading a reel with AI is a one-off cost per
reel; recommendations are cheap. Competing apps charge $7–12/month for importing
one reel at a time. We compete on choosing *across* saves and on accuracy for
Indian reels, not on price.

## 4. Value proposition
- **Before:** rewatches saved reels to remember what each one was; ends up
  repeating familiar dishes; a Google or YouTube recipe loses the twist they saved
  the reel for.
- **How:** a library of their own saves with each reel's twist on the card → mood
  prompt → 3 matches with "why it fits" → ingredients, Instamart cart and steps
  linked to reel moments.
- **After:** picks something new in about a minute and cooks the creator's
  version.
- **Alternatives today:** scrolling the Saved tab, searching Google or YouTube,
  reel-to-recipe apps (Wecipe, Pluck, ReelCook, Recip: one reel at a time),
  cooking the usual, ordering in.

## 5. Trade-offs (what we will NOT do)
- **No AI-invented recipes.** Only reels the user saved; the AI never makes up a dish.
- No ordering food or booking tables (Order and Dineout were dropped).
- No nutrition, diet or medical advice.
- No hosting of videos; we link to the original and credit the creator.
- No live Instagram integration in the prototype (no API for saved reels).
- No meal planning, social sharing or voice cook mode for now.

Saying no keeps the AI scope small enough to evaluate properly in 15 days.

## 6. Key metrics
- **North Star:** new dishes cooked from saved reels per user per week.
- **OMTM (capstone):** share of sessions where the user **picks a dish in under
  1 minute** and says they'd cook it.
  - **Baseline:** unknown. Measure it in sessions by timing users choosing from their
    own Saved tab first.
  - **Target:** set after the baseline.
  - **Window:** customer sessions, days 10–13.
- **Quality guardrail:** rubric pass rate on the golden set; **zero hard
  blockers** (invented quantity, wrong veg/non-veg, a reel not in the library
  recommended, a broken time or veg limit).

## 7. Growth (beyond the capstone, not built now)
Product-led. Input and acquisition come from the same action: **"Share to Saved
to Plate"** from Instagram. Possible revenue: an Instamart affiliate fee per cart.
Unit economics are unknown and out of scope for the capstone.

## 8. Capabilities
| Build | Partner / reuse |
|---|---|
| Reel → card extraction with honest labels (from reel / not shown / unclear) | Gemini (video + audio understanding) |
| Golden set + rubric for Indian reels (Hinglish, silent, "andaaz se") | Instamart (cart deep link; mocked now) |
| Matching: AI ranking + code-checked hard limits | Instagram (share sheet; links only) |

The capability we must get good at: **accurate, honest extraction from messy
Indian reels**, proven by evals.

## 9. Can't / won't (defensibility)
Honestly, it's weak. Extraction is becoming commoditised, and Instagram could build this
itself. Possible moats:
- the user's personal library and "cooked it" history (switching cost);
- measured accuracy on Indian reels (our golden set);
- the cooking-to-cart link.

For the capstone this matters less than showing the AI works and is honest.

## Coherence check
Vision (new dish, with the twist) → segment (variety-seekers who save reels) →
trade-off (only their own reels, never invented) → metric (pick in under a minute, zero
invented quantities). The pieces support each other. The weak point is
defensibility, which doesn't affect the capstone.

## What must be true, and the cheapest test
| Must be true | Test |
|---|---|
| Participants can share 10–15 of their saved reel links | Ask when booking sessions |
| Gemini extracts the twist and ingredients correctly from Hinglish and silent reels | Eval run 1 on the golden set |
| The app beats scrolling the Saved tab on time to decide | In-session: Saved tab first (baseline), then the app |
| Users trust the "not shown / unclear" labels rather than distrusting the whole card | Watch reactions in sessions; ask "would you cook from this?" |

## Open questions
- Where is the user validation recorded? (Needed to cite it in the PRD.)
- Veg/non-veg: is a wrong label a hard blocker for the team too? (Proposed: yes.)
- Is the 1-minute target right once we see the baseline?

## Assumptions to test
- Gemini handles silent and Hinglish reels well enough to pass the ship gate.
- Instamart cart is a useful step, not a distraction, in the demo.

## Recommended next step
Team reviews this canvas, then we write the **one-page AI PRD** in `03-prd/`
(`product-management:write-spec`) and log the problem choice as **D-002**.
