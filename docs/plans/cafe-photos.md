# Free cafe photos

Approved approach: Wikimedia Commons search with a representative image on no reliable match. No key or billing.
Scope: Existing cafe photo endpoint, on-demand image component, its tests, environment documentation and one locally bundled CC0 photo. Preserve saved trip data, voting and landmark photos.

- [x] Write and run failing Commons matching/attribution and representative fallback tests.
- [x] Replace unused Google requests with name-and-location constrained Commons image search.
- [x] Bundle a CC0 cafe photo, display its credit and an explicit representative label.
- [x] Verify full suite, production build, live endpoint/asset, and inspect the representative photo.

Known limit: Commons coverage is incomplete; ambiguous names or absent metadata fall back to the labelled representative photo. No Google services are called.

Validation: 454 tests passed, 11 existing tests skipped. TypeScript and production build passed, with existing dependency-annotation and bundle-size warnings. Live local JPEG served successfully; Landour Bakehouse returned no match and Cafe de Flore returned an attributed CC BY 2.0 photo from Commons. Representative photo visually inspected. Browser layout was not manually checked.
