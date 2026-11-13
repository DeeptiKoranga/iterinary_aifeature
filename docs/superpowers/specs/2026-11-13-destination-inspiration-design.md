# Destination inspiration
Approved approach: photo cards with discussion prompts on Brainstorm and AI waiting screens.
Reuse PlaceImage, Card and fetchPhotos; no dependencies, new keys or AI calls.
Show wildlife and nature, adventure, and famous sights. Named examples for bundled destinations are inspiration, not a confirmed itinerary. Unrecognised destinations get open discussion prompts and a destination photo when available; do not invent attractions.
Photos load independently, retain attribution and have illustrated fallbacks. Cache requests for the session; ignore old responses after a destination changes. Keep error and retry behavior.
Alternatives: a carousel hides useful prompts; another AI call delays the very waiting screen this improves.

## Follow-up: distinct waiting experience
User screenshots showed that the same three discussion cards repeated across all stages. Keep these cards on Brainstorm. On AI waiting screens, show a wide destination photo preview with automatic rotation, captions and previous/pause/next controls instead. Respect reduced motion on initial load. Hide empty voting controls until recommendations arrive. Reuse one cached photo batch across cards and slideshow, including a destination panorama; use illustrated placeholders for unavailable images. No new dependencies or AI calls.
Verified: 482 tests passed, 11 skipped; production build passed. Browser visual verification remains unavailable.
