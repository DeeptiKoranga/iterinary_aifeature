# Roamly — working prototype

AI-powered group trip research and itinerary planner, built to the spec in the
project Google Doc and the IIIT Hyderabad AI-for-PMs capstone brief.

## The idea in one line

The destination is fixed. Everyone says what they want in their own words; the
AI researches real activities, finds where the group genuinely disagrees, and
proposes a day-wise plan — then **deterministic code checks that plan** before a
human approves it.

## Architecture principle (from the spec)

> AI generates proposals. Rules validate objective constraints. Humans approve
> consequential decisions.

Concretely, the model **never** produces a number the app can compute:

| The model does | Plain TypeScript does |
|---|---|
| Extract trip requirements and preferences | Clock arithmetic and stop overlap |
| Research activities (grounded web search) | Travel-time feasibility |
| Find group conflicts, propose compromises | Cost totals and budget checks |
| Propose a stop order and times | Hard-constraint enforcement |
| Interpret "day 2 is too packed" | Fairness / least-served member |

`src/lib/validate.ts` is that second column. It can and does reject the model's
plan — including rejecting a stop the model invented.

## Honesty rules enforced in code

- `null` means unknown. The schemas make a missing price explicit instead of
  defaulting it to `0`.
- Every activity carries `verification_status` and an `unknown_fields` list.
- The cost panel says **"This is not the trip total"** whenever anything is
  unpriced — the spec forbids implying a partial estimate is a complete cost.
- Travel times are labelled estimates, because they are straight-line
  approximations, not road routing.
- An AI revision is a **proposal**. It is stored as a pending change request and
  is never applied without an explicit approval.

## Module map, and where each came from in the spec

Every module answers to a numbered section of the spec, so a reviewer can trace
a decision back to the document that asked for it (§21.3, artifact
traceability).

| Module | Does | Spec |
|---|---|---|
| `lib/tasks.ts` | Task registry: tier, token budget, variability, escalation; research themes and query templates | §5.1, §5.3, §5.4, §11.2, §11.3 |
| `lib/pipeline.ts` | The twelve named stages, each a small prompt | §7.2, §7.3, §24 |
| `lib/validate.ts` | Deterministic scheduling, cost, budget, constraints | §31, PART M |
| `lib/schemas.ts` | Structured output contracts | PART L |
| `lib/providers/types.ts` | Provider interface: `structured()` and `grounded()` | §22, ADR-04 |
| `lib/providers/keyring.ts` | Credential rotation across free accounts, per purpose | §11.5, §34 |
| `lib/providers/schema.ts` | Zod → Gemini OpenAPI-subset conversion | PART L |
| `lib/db.ts` | Entities from the data model | PART J |

### Task registry, not one model for everything

§5.1 assigns each task a capability class. `lib/tasks.ts` encodes that:

- **light** — trip and preference extraction, revision interpretation.
  Narrow structured work, temperature 0 (§11.2), small token budget (§11.3).
- **standard** — research extraction, itinerary generation.
- **reasoning** — conflict reconciliation and compromise generation, which §5.1
  calls out as "subjective multi-person trade-offs".

§5.4's escalation ladder is implemented literally: when a response fails schema
validation, the task is retried once on the tier its registry entry names, and
no further. Bounded by retry, cost and latency, as the spec requires.

### Research is four stages, not one call

§7.2 lists research as four separate steps and §7.3 explains why: smaller
prompts, better error attribution, measurable cost per stage.

1. **Query generation** — templates, *no model call at all*. §5.1 says this
   "may not require a separate LLM call", so it does not get one. Every theme
   is guaranteed a query, so a long interest list cannot starve one.
2. **Retrieval** — one grounded call per query. A failed query does not sink
   the step.
3. **Extraction** — batched by theme, so each prompt handles about four
   activities instead of ten in one shot. A theme that fails leaves the others
   intact.
4. **Place validation** — deterministic: de-duplication, coordinate sanity,
   reversed cost ranges, honesty labelling. No model checks its own work.

### Provider seam

Every model call goes through two methods on a `Provider` interface. Two
implementations ship, Gemini and Anthropic, chosen by `LLM_PROVIDER`. Nothing
above the seam knows which vendor answered.

The research split is also what makes Gemini usable at all: it cannot combine
Google Search grounding with a response schema, so evidence and structured
synthesis have to be separate calls anyway.

The app re-validates every structured response against the Zod schema itself. A
provider's "structured output" guarantee is not taken on trust.

### Credential rotation

Free-tier quota is metered per model **and** per account, and web-search
grounding carries its own separate daily cap. `keyring.ts` schedules several
free accounts behind one pipeline, tracking exhaustion per purpose so a spent
grounding quota does not disable plain model calls on the same key. It knows
nothing about Gemini or HTTP, which is what makes it unit-testable offline.

Add extra keys with `GEMINI_API_KEYS=key2,key3,key4`.

## Setup

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Default provider is Gemini. Get a free key, no card, at
<https://aistudio.google.com> → *Get API key*.

## Verify without any API key

```bash
npm run check:all
```

50 checks, no API key and no network:

| Suite | Checks | Covers |
|---|---|---|
| `check` | 17 | travel feasibility, cost totals, budget, hard constraints, duplicate stops, hallucinated stops |
| `check:schema` | 9 | Zod → Gemini conversion: nullables, enums, nested arrays |
| `check:research` | 13 | query coverage, de-duplication, coordinate and cost sanity, honesty labelling |
| `check:keyring` | 11 | per-purpose exhaustion, rotation, cooldown expiry |

Two of these suites exist because a live run found the bug first: a
negation-blind constraint matcher that blocked a compliant plan, and a missing
duplicate-stop check. Both now have regression tests.

## Stack

Next.js 16 · React 19 · Tailwind 4 · SQLite (`better-sqlite3`) ·
Gemini (`gemini-3.5-flash`) or Anthropic (`claude-opus-5-5`) · Leaflet/OSM.

SQLite, Leaflet and the Gemini free tier stand in for Supabase, Google Maps and
a paid LLM so the prototype runs at zero cost. Each is isolated behind one
module — `src/lib/db.ts`, `src/lib/geo.ts`, `src/lib/providers/` — and swaps out
without touching app code.

### Known limitation: free-tier quota

Gemini's free tier is rate limited and, under load, returns 503. A full trip run
is 6+ model calls including a grounded search, which can exhaust the quota. If
runs fail with `rate_limited`, either pace them or switch to
`LLM_PROVIDER=anthropic`.

## What is not built yet

The evaluation layer — golden dataset, human rubric, LLM-as-judge, ship gate.
Tracked as issues on this repo and done one at a time.
