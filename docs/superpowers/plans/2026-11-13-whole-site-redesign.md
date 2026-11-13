# Whole-site Redesign Implementation Plan
> Execute frontend tasks in parallel with exclusive file ownership; integrate and review afterward.
Goal: apply the approved design to all screens while retaining existing behavior.
Architecture: shared theme and layout primitives, immersive home, focused voting carousel, real extraction summary and task-specific planning pages.
Tech stack: existing React, TypeScript, Tailwind and Vitest. No dependency changes.
Spec: ../specs/2026-11-13-whole-site-redesign.md

Global constraints: backend/state/schema/parser/optimizer and App unchanged; no mock state or user-data rewrites; preserve callbacks, host gating, validation, evidence, votes, unverified ordering, error/retry and accessible mobile use.
Review focus: missing photos; empty/one/many records; keyboard and touch access; category/search hiding the focused card; stale/loading/error states; host versus guest; all prior uncommitted changes preserved.

- [x] Foundation + home: tokens, styles, header/layout/primitives, Dashboard, TripCard, CreateTrip presentation. Add real hero motion with local attributed images; test navigation/callbacks and reduced motion.
- [x] Voting: Recommendations/RecommendationCard and local carousel/tests. Keep all existing filters, vote callbacks, must-dos/tallies and unverified-last behavior. Test the new navigation and existing actions.
- [x] Extraction + AI wait + import: Preferences, PreferenceCard, AddPreference, Import, Working and DestinationSlideshow. Retain real data and all existing controls. Test edit/lock, import and loading behavior.
- [x] Planning pages: Invite, Join, Brainstorm, Logistics, Itinerary and local domain presentation. Distinct layouts; preserve forms, host controls, maps, unscheduled stops, costs and reoptimisation. Run affected tests.
- [x] Integration: full tests + production build, check protected-file hashes, review responsive layout and overall diff; fix regressions before completion. No commit, push or deployment requested.
