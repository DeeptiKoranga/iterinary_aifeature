# Unlocated ideas, voting and itinerary retention

User request: Missing map matches should remain listed, and users should be able to vote for them and keep them in the trip.

Final behavior: Unlocated names are searchable/filterable cards with origin labels and map-search links. Mapped and unlocated cards share the same per-person vote controls. IDs for unlocated ideas use a normalized name so votes survive reloads. Votes count toward progress, group totals and continuing to logistics. Selected unlocated ideas are retained in the itinerary under "Still to arrange", in every view. They do not enter route matrices or receive invented coordinates, costs or times. Selecting only unlocated ideas does not silently add unrelated mapped recommendations.

- [x] Regression tests reproduce missing unlocated names, missing voting controls and lost selections.
- [x] Preserve failed chat/model lookups, including map records filtered for review.
- [x] Show cards, search/category filters and compact attribution.
- [x] Share vote UI, wire stable IDs and retain selected unlocated ideas in the itinerary.
- [x] Verify full suite, build, saved votes and itinerary view switching.

Validation: 470 tests passed; 11 existing tests skipped. TypeScript and production build passed with existing dependency-annotation and bundle-size warnings. Focused UI tests passed after final markup formatting. Browser preview remains unavailable.

Limit: Unlocated selections remain unscheduled until their location is confirmed. A manual coordinate editor is outside this change.
