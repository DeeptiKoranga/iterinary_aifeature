# Spec coverage — what is built, what is not

Audited against *Roamly — Complete UX/UI Design and Technical Implementation
Specification v1.1*. Status is from reading the code, not from memory.

Legend: **Done** · **Partial** · **Missing**

---

## Functional acceptance criteria (§21)

| ID | Requirement | Status | Notes |
|---|---|---|---|
| FR-01 | Create trip | **Done** | |
| FR-02 | Interpret requirements | **Partial** | AI extracts and the fields are shown; the spec also requires *editable* confirmation. `PATCH /api/trips/[id]` exists but no UI calls it. |
| FR-03 | Research activities | **Done** | Sources and retrieval recorded. |
| FR-04 | Save activities | **Done** | Shortlist persists. |
| FR-05 | Join group | **Missing** | No invitation links. The organizer adds members directly; there is no member-facing entry point. |
| FR-06 | Submit preferences | **Partial** | Extracted and saved, but the spec's editable-chip confirmation step is not built, so `confirmed` is always 0. |
| FR-07 | Detect conflicts | **Done** | Severity, members on each side, proposed compromise. |
| FR-08 | Generate itinerary | **Done** | |
| FR-09 | Validate budget | **Done** | Unknowns disclosed, never counted as zero. |
| FR-10 | Validate schedule | **Done** | Overlap, travel feasibility, duplicates, day length. |
| FR-11 | Display map | **Done** | Leaflet/OSM instead of Google Maps. |
| FR-12 | Display route | **Partial** | Straight-line estimates, labelled as estimates. The spec calls for a routing API for real geometry and travel times. |
| FR-13 | Explain recommendations | **Done** | Per-stop reason, who it serves, sources. |
| FR-14 | Modify itinerary | **Done** | Natural-language revision. |
| FR-15 | Preview revisions | **Done** | Change list before applying. |
| FR-16 | Save revisions | **Done** | New version per approved change. |
| FR-17 | Undo changes | **Missing** | `GET /history` returns versions, but nothing restores one. |
| FR-18 | Review group plan | **Missing** | No approvals endpoint, table or UI. |
| FR-19 | Save and reopen | **Partial** | A trip reopens by URL; there is no "My Trips" list. |
| FR-20 | Handle failures | **Done** | Categorised errors, saved state preserved. |

**13 done · 4 partial · 3 missing.**

---

## API endpoints (§27)

Built: `/api/trips` · `/api/trips/[id]` · `/members` · `/research` · `/activities`
· `/itinerary` · `/revisions` · `/revisions/[rid]` · `/history`

| Missing | Purpose |
|---|---|
| `POST /api/trips/[id]/preferences` | Preferences are created through `/members`; there is no way to update one afterwards. |
| `POST /api/trips/[id]/approvals` | Group review. |
| `GET /api/trips/[id]/costs` | Cost breakdown; costs are returned inside the itinerary instead. |

---

## Data model (PART J)

Built: `trips`, `trip_members`, `preferences`, `places`, `research_evidence`,
`itinerary_versions`, `change_requests`, `ai_runs`.

| Missing | Consequence |
|---|---|
| `itinerary_stops` | Stops are stored as JSON inside `itinerary_versions`. Works for the prototype; cannot be queried per stop. |
| `approvals` | FR-18 cannot be implemented without it. |

Fields also absent from `trips`: `owner_id`, `title`, `origin`,
`destination_place_id`, `end_date`. No authentication exists, so there is no
owner to record.

---

## Screens (PART D)

| # | Screen | Status | Gap |
|---|---|---|---|
| 1 | Landing | **Done** | Copy differs from the spec's "Where are we going?"; no *My Trips*. |
| 2 | Smart Trip Setup | **Missing** | No confirmation panel with inline editing. Extracted fields are shown read-only on the trip page. |
| 3 | Explore | **Partial** | Cards, sources, uncertainty, shortlist all work. No category filters, no images, no detail drawer, no *Show more*, no AI research refinement input. |
| 4 | Group Preferences | **Partial** | Free-text input and extraction work. No editable chips, no invite, no privacy control. |
| 5 | Itinerary Generation | **Partial** | Generates and validates. No staged progress panel; one spinner covers the whole pipeline. |
| 6 | Itinerary Workspace | **Partial** | Timeline, travel legs, costs, group fit and tradeoffs are there. **No day selector** — every day renders at once. No per-activity actions (replace, remove, ask AI). |
| 7 | Contextual Map | **Partial** | Numbered markers, per-day colours, day polylines. No selected-day filter, no click-to-highlight between timeline and map, no mobile toggle. |
| 8 | AI Refinement | **Partial** | Works, with preview and approval. Inline panel rather than a side drawer / bottom sheet. |
| 9 | Cost Details | **Partial** | Compact summary with honest unpriced warning. No breakdown by category (activities, transport, food, accommodation), no cost-delta after a revision. |
| 10 | Group Review | **Missing** | Not built. |

---

## Visual design system (PART E)

| Item | Status |
|---|---|
| Design tokens — teal `#176B63`, background `#F8F7F3`, all 9 colours | **Done**, exact |
| Inter, type scale, 8px spacing, 12–16px radii, 44px touch targets | **Done** |
| `prefers-reduced-motion` | **Done** |
| shadcn/ui | **Missing** — components are hand-rolled |
| Drawers / bottom sheets / toasts / skeletons | **Missing** |
| Destination photography | **Missing** |
| Mobile layout | **Unverified** — responsive classes are written but never tested at phone width |

---

## Component library (PART F)

None of the 20+ named components exist as reusable components. The UI is two
page files plus `TripMap`. Everything is inline JSX.

This is the single largest divergence from the spec, and it is why most screen
gaps above exist: without `SideDrawer`, `BottomSheet` and `EditableChip` there
is nowhere for the detail, cost-breakdown and refinement patterns to live.

---

## What is stronger than the spec requires

- **Deterministic validation** (`lib/validate.ts`) goes beyond §31: duplicate
  stops, least-served member, negation-safe hard-constraint matching, and a
  guard against invented past dates — the last two added after live runs
  produced those exact failures.
- **Honest degradation**: when web grounding is unavailable, research still
  runs and every activity is forced to `unverified` with sources stripped, in
  code rather than by prompt.
- **Provider seam and keyring** (§5.1, §11.5): per-task model tiers, escalation
  on schema failure, and credential rotation across accounts.
- **80 offline checks** runnable with no API key or network.

---

## Honest summary

The **AI pipeline and the rules layer are ahead of the spec**. The **UI is
behind it** — the four views exist and the core loop works end to end, but the
progressive-disclosure patterns the spec is built around (drawers, sheets,
editable chips, day selector) are not implemented, and the collaboration
features (invite, approvals, undo) are absent entirely.

Judged by the spec's own Definition of Done — *"Visual controls without
meaningful behavior should not be presented as completed features"* — nothing
built is fake. What exists, works. There is simply less of it than the spec
describes.
