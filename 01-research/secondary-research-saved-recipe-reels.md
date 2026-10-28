# Secondary research: saved recipe reels (2026-10-27)

Back to the original problem: people save cooking reels but struggle to turn
them into a meal. Collected after rounds 2–4 (other problems) were set aside.

**Limits.** Figures come from search summaries and vendor pages. Verify before
the PRD. No Indian-specific data on saving vs cooking was found.

## Market signal: many apps already do "reel → recipe"
Several apps launched to turn Instagram / TikTok / YouTube Shorts links into
recipes with AI. This means the pain is real enough to build for, **and** that
plain extraction is no longer unique.
- **Wecipe**: paste a TikTok/Reels/Shorts link; AI extracts ingredients,
  quantities and steps, and translates. [Evidence: [Product Hunt](https://www.producthunt.com/p/wecipe-import-de-recettes/wecipe); App Store listing "Wecipe - Recipe Importer"]
- **Pluck**: "AI watches the video or reads the page"; $7–12/month.
  [Evidence: [Product Hunt](https://www.producthunt.com/products/pluck-ai-video-recipe-saver)]
- **ReelCook**: 5 free AI extractions/month + 1 meal suggestion/day.
  [Evidence: App Store listing "ReelCook", checked 2026-10-27]
- **Recip**: "Save recipes from reels, links & photos. Actually cook them."
  [Evidence: [Product Hunt](https://www.producthunt.com/p/recip-recipe-keeper-and-meal-planner/recip-recipe-keeper-and-meal-planner)]
- **TapCook** ("Make What You Scroll") warns that output "may be incomplete or
  inaccurate" because it is generated from third-party content, i.e. the
  hallucination risk we flagged. [Evidence: App Store listing "TapCook: Make What You Scroll", checked 2026-10-27]

## Saving vs cooking
- Unverified: a blog cites a 2025 IFIC survey saying **only 12% of saved social
  recipes are ever cooked** and 73% of 18–34s save recipes weekly. The original
  survey was not found. **Do not cite until verified.**
  [Source: [Nutrola blog](https://nutrola.app/en/blog/stop-saving-tiktok-recipes-youll-never-cook)]
- A study of 406 TikTok users: 97% have followed a recipe found on the app.
  [Evidence: [Tubefilter](https://www.tubefilter.com/?p=191013)]
- Food creators use "comment RECIPE → auto-DM" because many people who ask for a
  recipe never go and find it. [Evidence: [Jupiter blog](https://www.jupiter.co/blog/instagram-dm-automation-food-creators), vendor claim]

## What this means for us [Assumption]
- The gap is not "extract a recipe"; others do that. Possible gaps:
  1. **Indian reels**: Hinglish voice-over, "andaaz se" quantities, silent
     reels with only on-screen text. Unknown how well existing apps handle these.
  2. **Choosing across many saves**: the apps import one reel at a time; none
     found that answers "which of my saved reels can I make now?"
  3. **Keeping the creator's unique step** instead of producing a generic recipe.
