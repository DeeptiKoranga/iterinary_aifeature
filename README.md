# JOVI

AI-assisted group trip planning. A group brainstorms in WhatsApp, JOVI extracts
everyone's preferences and hard constraints from the exported chat, discovers
real places at the destination, collects votes, and produces one optimized
itinerary.

**Status: complete, Milestone 9 of 9.** The whole journey runs end to end
against live services, verified on a destination never used in development.
Extraction quality is verified by a golden set that runs the real model.

## Running it

```bash
npm install
npm run dev
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server on :5173 |
| `npm run build` | Typecheck, then production build |
| `npm run typecheck` | Types only |
| `npm test` | Every test |
| `npm run test:dom` | Component tests only |
| `node --env-file=.env scripts/benchmark-places.mjs` | Geoapify coverage evidence |
| `npm run check:secrets` | **M0 gate** — fails if any secret reached `dist/` |

## Architecture in one paragraph

The client holds all state in a single reducer and persists it to IndexedDB.
Deterministic work — WhatsApp parsing, vote tallying, scheduling, routing
arithmetic, itinerary edits — runs in the browser and costs nothing. Only two
things call a language model: extracting preferences from the chat, and
personalizing recommendations over places already fetched from a real API.
Those go through Make.com for orchestration, behind a server-side proxy that
holds every credential. The itinerary optimizer is plain TypeScript, because
hard constraints must be enforced absolutely rather than probabilistically.

Full design: `jovi-blueprint.md`.

## Layout

```
proxy/        Server-side. The only place credentials exist
src/
  components/
    primitives/   Button, Card, Pill, Avatar, Input, Stepper, Tabs,
                  ProgressRing, Modal, Toast
    layout/       AppHeader, JourneyProgress, ScreenShell, StickyActionBar
    domain/       TripCard, MemberList
  screens/        One folder per journey step
  state/          Reducer, Context, selectors — one source of truth
  data/           Dexie schema and repositories
  places/         Geocoding interface + offline gazetteer
  whatsapp/       Export parser — deterministic, no LLM
  styles/         tokens.css — the design system
  types/          Domain types
```

Screens stay thin and compose components. Business logic lives in modules, not
in screens.

## State and persistence

All trip state lives in one reducer. A middleware effect writes it to IndexedDB
after every change, and the app refuses to persist anything until hydration has
finished — otherwise a slow first read would let the empty initial state
overwrite stored trips.

`applyAction(state, action, now)` is the deterministic core; `reducer(state,
action)` wraps it with the real clock for React. Tests drive the core directly,
so no test depends on wall-clock time.

The Dexie schema is versioned from v1. Later milestones add tables
(`placeCache`, `routeCache`, `aiCache`, `votes`, `itineraries`) as new versions,
so a schema change never wipes a trip mid-rehearsal.

## Place discovery

Destination input is open text. Names resolve through Geoapify, behind the
proxy, falling back to a bundled list of 15 Indian destinations when the
network or quota fails. An unrecognised name is still accepted, with
`source: "pending"` — refusing one would break a product requirement.

**Candidates come from three sources, because one does not work.** The M4
benchmark (`m4-findings.md`) found that Geoapify category search returns
statues, memorials and a district jail for Indian attractions, and no famous
landmark at all — OpenStreetMap tagging in India simply does not mark them.
The same places geocode perfectly **by name**.

| Source | Used for |
|---|---|
| Names from the WhatsApp chat | Seed candidates — free, highest signal |
| Geoapify category search | Cafés and restaurants, where OSM tagging is reliable |
| Model-proposed names, geocoded | Attractions and activities |

Every named candidate is verified by the geocoder, so a name that does not
resolve — or resolves more than 60 km away — is dropped and reported. A second
guard scores name similarity, because proximity alone is not enough: "Kempty
Falls" resolved to "Kempty APHC" (a health centre) and "Landour" to "Landour
Community hospital" before that guard existed.

## The AI layer

Two calls per trip, both cached by `promptVersion + hash(input)`. Voting,
arithmetic, routing, scheduling and itinerary edits never call a model — those
modules do not import `src/ai/` at all.

**Task 1 — preference extraction.** One call. The chat is fenced and the
system prompt states it is data, never instructions. The response is validated
twice: against a zod schema, and against the participant roster, because a
profile for someone who is not in the chat is a failure rather than something
to tidy up.

**Names never leave the browser.** Participants are replaced with `P1…Pn`
before the request and restored after — in author fields, inside message text,
and in the model's own free-text output. Google's unpaid tier may be read by
human reviewers, so this is worth the few lines it costs. It is a reduction,
not a fix: schedules, dietary and mobility details still go in the prompt. See
`m5-provider-notes.md`.

**Task 2 — recommendations.** One call. The model ranks places that already
exist and suggests names for ones the map data missed, because no geodatabase
answers "what is worth visiting" (see `m4-findings.md`). Two deterministic
guards run afterwards, neither involving a model: a ranked entry must name an
id we supplied, and a suggested name must survive geocoding plus the
name-match check. Nothing unverified reaches the UI.

The schema has **no price and no opening-hours field anywhere**, so the model
cannot invent them — a test asserts this. Prices and hours come from Geoapify
or are shown as unknown.

Run the quality gate with a key present:

```bash
npm test                 # golden set runs automatically, 3 times
GOLDEN_RUNS=10 npm test  # check consistency harder
```

Without `GEMINI_API_KEY` those tests skip rather than fail.

### What the golden set found, and what fixed it

The model reliably got the hard parts right — the hard/soft distinction and
per-person scoping both held across runs. It did **not** reliably return both
ends of a time range, returning `startTime: "10:00 AM"` with no end, from a
message that plainly says "10 AM to 3 PM". A start with no end cannot protect
anything, so the most important constraint in the demo was unschedulable.

Sharpening the prompt did not fix it. Two deterministic steps did:

- **`normaliseTime`** accepts the formats a model actually returns — "10:00
  AM", "3 PM", "9 a.m." — and converts them to `HH:MM`. A sentence still
  fails, so the strictness stays where it matters.
- **`recoverTimeRange`** reads the missing end out of the evidence quote the
  model already cited.

That second one is the general lesson: when the model has already given you
the raw text, parsing it is more reliable than asking again.

### When the model cannot be reached

Free-tier capacity comes and goes within seconds, so every call walks a model
fallback chain and retries twice with backoff. A hang counts as a busy model
rather than a broken one, because an overloaded endpoint accepts the
connection and never answers.

If every attempt fails, a saved example of the bundled sample chat is used —
and the UI says so, in a banner, every time. It is offered **only** for the
bundled sample, because presenting someone else's preferences as this group's
would be worse than failing. Any other chat gets the honest error.

The telemetry panel (bottom left) shows calls made, cache hits, tokens and
fallbacks, so the two-calls-per-trip claim can be checked rather than trusted.

## Testing

Most tests run in Node, because most of this codebase is pure logic and does
not need a browser. Component tests opt into a DOM with a
`// @vitest-environment happy-dom` docblock, so the fast majority stays fast.

The component tests exist because of a specific bug: typing one letter into a
dialog moved focus off the input, making it impossible to enter anything
longer than a character. Nothing in the suite could catch it, because focus
has no meaning without a DOM.

Those tests are written against behaviour — "can you type a word" — not
against the implementation, and they were verified by reverting the fix and
watching them fail with `expected 'M' to be 'Mussoorie Getaway'`. A test that
has never failed has not been shown to test anything.

## Invites

The Invite screen gives a copyable link and a Share button, lets the host add
people by name, and collects the WhatsApp group link. Opening the link asks
for your name and adds you to the trip.

The link is a hash URL (`/#/join/<tripId>`), so it needs no router and no
server rewrite rules — the same link works on a dev server and on static
hosting.

**It only works in the browser that holds the trip.** Trips live in that
browser's IndexedDB, so a link opened on another device finds nothing, and the
join screen says exactly that rather than failing silently. Making invites
work across devices needs shared storage, which is a deliberate non-goal here.

### How people get matched

By **name, case-insensitively**, when the chat is imported. A trip starts with
the host; importing the chat adds anyone whose name is not already there, and
always as a member, never as a host.

The limitation is worth knowing: if WhatsApp exports someone as "Kiran Sharma"
and they were added as "Kiran", you get two people. That is why the Invite
screen tells you to use the names people go by in WhatsApp.

### Ambiguous destinations

Place names are not unique. "Kochi" is a city in Kerala and a prefecture in
Japan, and the geocoder returns Japan. An exact match against the curated list
now wins, so the 15 bundled destinations resolve the way an Indian traveller
means them. Anything not in that list still goes to the geocoder, so open
destination input is unaffected — but the resolved label is always shown, so a
wrong reading is visible rather than silent.

## Screens

`Preferences` shows what Task 1 read from the chat, split into yours and
everyone's. Hard constraints get a distinct treatment and a "Can't move"
label, and every item can be traced back to the message it came from. The
group view is built by deterministic set logic in `state/groupProfile.ts`, not
by asking a model to summarise its own output.

That aggregation produces the split-party insight the product is built around,
without any AI: *"Kiran is out; Aman and Vijay still keen. You can split up
for this one."*

`Recommendations` shows verified places with their match, reason, and who they
suit. Each card states where it came from — "You mentioned this", "Found on
the map", "Suggested for you" — and shows the resolved address, because a
proposed name can resolve to a real but wrong place and that must be visible.
Opening times read "unknown" when Geoapify has none rather than being invented.

## The optimizer

`src/optimizer/` is plain TypeScript. No model, no network, no React — it
takes an input and returns an itinerary, which is what makes it testable
against assertions rather than inspected by eye.

Four stages, and the order is the design:

1. **Protect constraints.** Anything violating a hard constraint is removed.
2. **Fit the time.** Fixed bookings are anchors; meals and breaks are reserved.
3. **Cluster and order.** Nearby stops are grouped, then ordered by nearest
   neighbour and improved with 2-opt.
4. **Score.** Votes, must-dos, who is served, cost and travel — weighted.

Scoring never sees an infeasible plan, so no weight can trade away a work
block. That separation is the reason this is not a model.

The 18 assertions in `src/optimizer/__tests__/optimizer.test.ts` are the real
specification: Kiran is never scheduled during her Friday block, never put on
an adventure activity on any day, Vijay still gets his, a fixed booking stays
at exactly its stated time, and the same input with the same seed produces a
byte-identical itinerary.

### The workspace

Three views over the same day. **Group** is the timeline with a Leaflet map of
the day's route. **Everyone** is four time-aligned columns — the view that
makes the group's shape visible: who is together, who is working, where the
day splits. It scrolls horizontally on a narrow screen rather than reflowing,
because losing the shared time axis would lose the point of it.

Re-optimization runs the optimizer again with a different seed and shows a
before-and-after diff. It is free and deterministic, so the preview is exactly
what applying it produces — and when nothing better exists it says so instead
of inventing an improvement.

Pinning an activity makes it survive re-optimization, the same mechanism fixed
bookings use.

### Costs

`src/optimizer/costs.ts` is pure arithmetic with its own tests. Transport comes
from real road distances; everything else uses typical prices by category.
A booking is marked **Booked**, everything else **estimate**, and the panel
says plainly that none of it is a quote — no free API gives reliable Indian
ticket prices, so inventing one would be worse than admitting it.

### Map attribution

Tiles are OpenStreetMap, which needs no key. The attribution line is not
decoration: OSM requires it, and Geoapify's free tier requires a follow-link
for the place and routing data behind the stops. Both are in the map control.

### Travel times

Real distances come from Geoapify's route matrix through the proxy. When it is
unavailable the optimizer falls back to straight-line distance times 1.4.

That fallback is a safety net, not an equivalent: Mussoorie to Kempty Falls is
**11.2 km by road** and the fallback estimates 5.6 km, because the road climbs
through the hills. The plan still builds offline, but the numbers are worse —
which is why the matrix is worth its 130 credits.

## The proxy

`proxy/` holds the only code that sees an API key. In development a Vite plugin
mounts it at `/api`; in production the same `route()` function runs in the
host's function runtime. The client never builds a Geoapify URL — verified by
`npm run check:secrets`, which greps the built bundle.

## WhatsApp import

The export is parsed in the browser by `src/whatsapp/parser.ts`. No network
call, no language model — this is deterministic string work, and treating it
as anything else would cost tokens for a worse result.

Handled: iOS bracketed and Android dash formats, 12- and 24-hour times, 2- and
4-digit years, CRLF, UTF-8 BOM, iOS direction marks, multi-line messages,
media placeholders, and system lines (joins, group renames, the encryption
notice), which are counted and reported rather than silently dropped.

The file is untrusted input, so: size and extension are checked before reading,
every regex is bounded against catastrophic backtracking, and the author
pattern is capped at 60 characters so a long run of prose before a colon cannot
become a participant. The parser attaches **no meaning** to message text — it
only separates who said what and when. Interpretation happens later, behind
schema validation.

Date order is genuinely ambiguous (`12/11/26`). When a component exceeds 12 it
must be the day; otherwise day-first is assumed, matching the Indian exports
this targets. Nothing downstream depends on it — the optimizer works from
logistics the host enters.

## The design system

Palette, typeface and corner radii come from the product spec and are fixed.
The type scale (44/32/24/19/16/14/13) and spacing rhythm (4px base) were
derived to fit them.

One deliberate asymmetry: a current trip is a large, image-led card at 26px
radius; a past trip is a quiet single row at 14px with a thumbnail. The
contrast is what tells you which is which, without a label doing that work.

### A known contrast limit

`--color-muted` (#6e7d76) on `--color-ivory` measures **~3.85:1**. That clears
WCAG AA for large text but misses the 4.5:1 needed for normal body text. The
spec prescribes this value, so it stays — but small supporting copy uses
`--color-muted-strong` (#5c6b64, ~4.9:1) instead. If the two greys ever need to
be reconciled visually, that is a design decision, not a code change.

## Rules that must not erode

1. No file under `src/` imports from `proxy/`.
2. No credential gets a `VITE_` prefix. Vite inlines those into the public
   bundle. `npm run check:secrets` enforces this against `dist/`.
3. Voting, arithmetic, routing, scheduling and itinerary edits never call a
   language model.
