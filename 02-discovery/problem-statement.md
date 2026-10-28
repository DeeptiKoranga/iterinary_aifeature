# Problem statement: Saved to Plate (working title)

**Status:** draft for team approval · 2026-10-28 · log as D-002 once approved

**One line:** Home cooks who save cooking reels spend too long deciding what to
cook and fall back on repeating the same dishes, because their saved reels can't be
searched by mood, time or kitchen, and rewatching them one by one is the only
way to remember what each reel was.

## User and job
- **User:** home cooks who save cooking reels on Instagram as their go-to
  source of new dishes and cook at home at least a few times a week.
- **Job to be done:** When I'm about to cook and want something different from
  my usual dishes, I want to quickly pick one of my saved reels that fits my
  mood, time and kitchen, so I can cook something new, with the twist that made
  me save it, without rewatching reel after reel.

Evidence: people want to cook something new and use reels as their source
[Assumption: team user validation, source not yet recorded; **add who/when
as anonymised IDs to `01-research/`** to make this Evidence]. Reel-to-recipe
apps exist, at least one paid [Evidence: `01-research/secondary-research-saved-recipe-reels.md`].

## Build-vs-rules case

| Question | Answer |
|---|---|
| **Non-AI baseline** | (1) Scroll the Saved tab and rewatch. (2) Instagram collections, organised by hand. (3) Search the dish name on Google or YouTube. (4) A form where the user tags each reel by hand (time, veg, spice), then filters |
| **Why the baseline fails** | (1)–(2) are the pain itself. (3) loses the creator's twist, which is why they saved the reel. (4) works only if users tag every reel, and nobody tags 50 reels |
| **What only AI can do** | **Read the reel**: voice-over (often Hinglish), on-screen text and visuals → ingredients, steps, X factor, time, diet. **Understand the request**: "running late, kuch cheesy" → filters + ranking |
| **What stays rules** | Hard filters (diet, never-include, allergies, equipment), max time, hiding recently cooked dishes, checking a recommended reel exists. Code, not AI, so the model can't break them |
| **Accuracy needed** | Ingredients ≥90% found per reel with no key ingredient missing; steps complete and in order; X factor correct on most reels. **Zero tolerance**: invented quantities, wrong veg/non-veg, missed allergens |
| **What errors cost** | A missing ingredient → a failed dish or an extra shop run (medium). An invented quantity → a ruined dish and lost trust (high). Wrong diet or allergen → a religious, ethical or health harm (**critical**). Generic X factor → the product loses its point (medium) |
| **Why AI is worth it** | Without AI, the user (or we) would have to watch and tag every reel by hand. That manual tagging is the exact effort we're removing |

## Reachability
Screener: *"Do you save cooking reels, and do you cook at home a few times a
week?"* Each teammate recruits 1–2 people outside our class (family, flatmates,
friends at other colleges or workplaces). Each participant WhatsApps 10–15 of
their saved reel links before the session. Rule 6: classmates and teammates
don't count.
