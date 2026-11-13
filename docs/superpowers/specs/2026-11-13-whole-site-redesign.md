# JOVI whole-site redesign
Approved by the user after reviewing output/jovi-new-direction.html.

Intent: make every screen feel like a fun group travel experience. Warm ivory, charcoal, fresh lime, expressive sans/serif typography, generous rounded corners and purposeful motion. Photography anchors discovery; details use clean, readable panels.

Coverage: dashboard/home with card-to-background expansion; create-trip modal; invite and join; Brainstorm; import; extraction/preferences; AI working/error states; voting; logistics; itinerary, costs and reoptimisation; shared navigation/primitives.

Voting: engaging focused carousel and a usable all-places view, real vote/must-do callbacks and tally; search and category filtering remain. Verified ideas precede unverified ideas, including cafes. Preserve selected unverified ideas and all warnings.
Extraction: real participant profiles, source evidence, interests/budget/constraints, existing edit/remove/lock actions; desktop split composition, responsive mobile layout. No mock data in the app.

Protected behavior: do not modify API contracts, proxy handlers, AI calls/prompts, optimizer/routing, repositories, persistence, state/types, parser or App orchestration. Preserve every existing action, host permission, field validation, error, retry and no-data state. No new npm dependencies. Existing uncommitted user edits must survive.

Accessibility: keyboard and touch actions, visible focus, readable contrast and text, prefers-reduced-motion, photo fallbacks and attributions. Never require hover or swiping.

Approved follow-up: reference-style scenic homepage with oversized lettering, floating destination card and automatic expanding-photo transitions. State/region inspiration galleries may include sights absent from chat; clearly label inspiration and show all available photos, with different starting views by phase. Cover all bundled destinations, reuse successful lookups and serialize batches through the existing photo endpoint. Keep backend behavior unchanged.

Approaches: isolated feature skins would leave inconsistent pages; a shared visual foundation plus screen-specific layouts gives the approved coherent result. Use the latter, preserving functional components beneath it.

Ruling: implement in the existing checkout with a source snapshot because the required app state includes substantial uncommitted work that a clean HEAD worktree would omit. Rollback snapshot is ../output/jovi-redesign-baseline; protected-file hashes verify no backend changes.
