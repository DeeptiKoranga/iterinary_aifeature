# Destination Inspiration Implementation Plan
> Execute inline in the current session.
Goal: show destination photo cards and discussion prompts before and during AI work.
Architecture: one reusable DestinationInspiration component with curated names for bundled destinations, using fetchPhotos and PlaceImage. Integrate into Brainstorm, Working and Recommendations loading state.
Tech stack: existing React, TypeScript, Tailwind and Vitest.
Spec: ../specs/2026-11-13-destination-inspiration-design.md
Constraints: no new dependencies, keys, AI calls or changes to voting/persistence.
Review focus: missing or broken images; failed photo service; changed destination and stale responses; repeated requests; error/retry and loading integration.
- [x] Add component tests; observe failure before implementation.
- [x] Add curated inspiration and component; run component tests.
- [x] Integrate all three screens and pass trip to Working callers; test integrations.
- [x] Run full tests and production build; review diff without reverting existing edits.

Verification: 44 test files pass; 478 tests pass and 11 skipped. Production build passes (existing large-chunk warning). Live local /api/photos returned all three Goa photos. Browser preview could not be inspected because the browser access host is unavailable. Existing App test now waits for the completed result instead of matching a same-named inspiration card.
