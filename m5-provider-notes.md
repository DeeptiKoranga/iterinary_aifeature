# M5 — LLM provider notes

**Decision:** Gemini Flash-class, same API for both tasks (set 2026-11-11).
**Checked against Google's live docs on 2026-11-11.** My training data predates
these models, so none of this is from memory.

## Current Flash-class models

| Model code | Notes |
|---|---|
| `gemini-3.8-flash` | Most capable Flash. 1M context. **Recommended for both tasks** |
| `gemini-3.6-flash` | Previous generation |
| `gemini-3.5-flash-lite` | Fastest and cheapest; migration target for deprecated 2.5 Flash |
| `gemini-3.1-flash-lite` | Older Lite |

**Do not use `gemini-2.5-flash`** — deprecated, closed to new users, and from
1 December 2026 all requests route to `gemini-3.5-flash-lite`. Most tutorials
still name it.

**Recommendation: `gemini-3.8-flash` for both tasks.** Extraction has to hold
a hard-versus-soft distinction and per-person scoping — the subtle part of the
whole product. At two calls per trip, the cheaper Lite model saves almost
nothing and risks the thing that matters. If 3.8 Flash proves overkill on the
golden set, dropping to Lite later is a one-line change.

## Free tier and personal data — needs a decision

Quoting Google's Gemini API Additional Terms (effective 23 March 2026),
"How Google Uses Your Data":

> When you use Unpaid Services... Google uses the content you submit to the
> Services and any generated responses to provide, improve, and develop Google
> products and services and machine learning technologies

> To help with quality and improve our products, human reviewers may read,
> annotate, and process your API input and output.

> Do not submit sensitive, confidential, or personal information to the Unpaid
> Services.

JOVI's Task 1 submits an entire group chat. The sample export alone contains,
for four named people:

- a work schedule (Kiran, Friday 10:00–15:00)
- a mobility limitation (Kiran — minimal walking, no steep uphill)
- a dietary restriction (Diksha — vegetarian)
- personal budget limits

That is personal information by any ordinary reading, and some of it is
health-adjacent. Google's own terms say not to send it on the unpaid tier, and
human reviewers may read it.

### This is not a blocker for the demo, but it is a boundary

The bundled sample chat is **fabricated demo data**, not a real conversation.
Building and testing against it on the free tier submits nothing real.

The line is crossed the moment a real group's export goes through. So:

| Use | Tier | Why |
|---|---|---|
| Development and demo on the bundled fixture | **Free is fine** | No real personal data |
| Any real group's chat | **Paid required** | Paid tier is not used for training or human review |

Paid cost at this volume is negligible — two Flash-class calls per trip — but
it needs a billing account, which is a decision, not a default.

### Defence in depth, regardless of tier

Pseudonymise before the request: replace participant names with `P1…Pn`
client-side, map back on the response. The roster never leaves the browser.
This does not remove the schedule, dietary or mobility content, so it is a
reduction rather than a fix, but it is cheap and it means a leaked prompt
carries no names.

### One more restriction

> You may use only Paid Services when making API Clients available to users in
> the European Economic Area, Switzerland, or the United Kingdom.

Not an issue for a single-browser demo in India. It would be for any real
launch touching those regions.

## API shape (verified 2026-11-12)

Gemini moved to the **Interactions API** in June 2026; `generateContent` is
legacy. Older examples do not apply.

```
POST https://generativelanguage.googleapis.com/v1beta/interactions
  x-goog-api-key: <key>
  Api-Revision: 2026-05-20
{
  "model": "gemini-3.8-flash",
  "system_instruction": "...",
  "input": "...",
  "response_format": { "type": "text", "mime_type": "application/json", "schema": {...} },
  "store": false
}
```

Two details that matter:

- **The response is a step history**, not a single message — it includes the
  model's own thinking. Taking the first text found returns reasoning instead
  of the answer, so the client walks backwards to the last `model_output`.
- **`store` defaults to true.** The Interactions API keeps requests server-side
  for conversation continuity. JOVI needs no continuity and sends other
  people's chat, so every call sets `store: false`.

## Task 2 — settled design, for approval

### Why your brief and the M4 evidence can both hold

Your brief asks for one call that ranks verified places and returns only
verified IDs, inventing no places, prices or opening hours. The obstacle was
never the ranking — it was that no API can supply good attraction candidates
to rank.

Three sources were tested. All of them answer "what is here"; none answers
"what is worth visiting":

| Source | Result |
|---|---|
| Geoapify categories | Statues, memorials, a district jail. No landmarks |
| OpenTripMap | Same OpenStreetMap tagging, so the same defect. Rejected |
| Wikipedia geosearch | Schools, metro stations, government offices. No Charminar |

Geocoding **by name** works perfectly every time. So the only real question is
where names come from. Two sources, and neither is an API:

1. **The group's own chat.** Task 1 already returns `mentionedPlaces` — for
   the sample chat that is Kempty Falls, Mall Road, George Everest and
   Landour. Free, and the highest-signal source there is.
2. **The model's world knowledge.** It knows Charminar matters and Osmania
   Medical College does not. That judgement is the thing no geodatabase holds.

### The design

One call. The model receives the confirmed group profile and the verified
places already in hand, and returns two arrays:

```ts
{
  // Ranking of places that ALREADY exist and are already verified.
  ranked: Array<{
    placeId: string      // must be one of the supplied IDs
    matchPercent: number
    reason: string       // under 15 words, cites a specific preference
    bestFor: string[]    // participant names
    flags: Array<{ participant: string; constraint: string }>
  }>

  // Names only. No IDs, because these places are not verified yet.
  suggested: Array<{ name: string; why: string }>
}
```

Then, deterministically and with no model involved:

1. Every `ranked.placeId` is checked against the supplied set. An unknown ID
   is dropped — the model cannot smuggle in a place by inventing an ID.
2. Every `suggested.name` is geocoded and name-matched by the same guard that
   fixed "Kempty Falls → Kempty APHC". Anything that fails is dropped, taking
   its `why` with it.
3. Survivors join the candidate set with their reason attached.

### How this satisfies each of your constraints

| Your constraint | How it holds |
|---|---|
| One recommendation call per trip | One call. Verification is deterministic |
| Only verified place IDs | `ranked` IDs are checked against the supplied set. `suggested` carries no IDs at all and nothing from it reaches the UI unverified |
| Must not invent places | Geocoding is the gate. An unresolvable name is discarded |
| Must not invent prices or opening hours | **The schema has no price or hours fields.** The model cannot emit them. Those come from Geoapify or are shown as unknown |
| Cached | Keyed on `promptVersion + hash(profile + candidate IDs)`, same as Task 1 |

The price and hours guarantee is worth noting: it is structural rather than
instructional. A prompt rule can be ignored; a field that does not exist in
the schema cannot be filled.

### Cost

One Gemini call, plus roughly 10–15 Geoapify geocoding credits for the
suggestions, against 3,000/day. Cached per destination afterwards.

### The residual risk, stated plainly

A suggested name can still resolve to a real-but-wrong place that happens to
share a name. The name-match guard caught both such cases in the M4 run, but
it is a filter, not a proof. The UI will show the resolved address on each
recommendation so a bad match is visible rather than silent.

### What I need from you

Approve this, or tell me which constraint you would rather hold differently.
If you would prefer the model never proposes anything, the honest consequence
is that attractions come only from the chat — fine for Mussoorie, where the
group named four places, and empty for any destination nobody discussed.


---

## Quality gate — first real run (2026-11-12)

### Capacity is a live constraint, not a footnote

Every Flash-class model returned `503 high demand` at some point during
testing, including the Lite models. `gemini-3.8-flash`, `gemini-3.7-flash` and
`gemini-3.6-flash` were unavailable for the whole session; only
`gemini-3.5-flash-lite` and `gemini-3.1-flash-lite` ever served, and by the end
of the session those were 503 too.

The client now walks a fallback chain and treats a hang as a busy model rather
than a broken one — an overloaded endpoint accepts the connection and never
answers, which is indistinguishable from a crash unless you handle it.

**All results below come from `gemini-3.5-flash-lite`**, not the recommended
3.8 Flash, which has never been reachable.

### What it got right

All ten golden-set assertions passed, twice.

| Expected | Result |
|---|---|
| Kiran's Friday work block → `hard` | correct |
| Kiran's refusal of adventure → `hard`, scoped to her | correct, and not a group ban |
| Diksha vegetarian → `hard` | correct |
| Vijay's adventure → `must_do` | correct, found twice |
| ₹4,000 → group budget | correct, as `amountInr: 4000` |
| Evidence on every item | correct, with accurate quotes |
| No invented participants | correct |
| Places named by the group | Landour, Kempty Falls, Mall Road, George Everest |
| Conflicts | empty, which is right — Vijay and Kiran is a split-party case |

The hard/soft/must_do distinction and the per-person scoping both held. Those
were the parts most likely to fail, and they did not.

### Two defects found

**1. Half a time range is worse than none.** The work block came back as
`startTime: "10:00 AM"` with **no `endTime`**, from a message that plainly
says "10 AM to 3 PM". A start with no end cannot protect anything, so the most
important constraint in the demo was unschedulable.

My own assertion was too weak to catch it — it checked only that "Friday"
appeared somewhere. The test now requires both ends.

**2. The structured fields drift between runs.** One run produced a sentence
in `startTime`. This is variance, not a one-off: the same prompt and input
gave differently-shaped output on consecutive runs.

Both are addressed in `extraction.v2`, which states the format explicitly
("10 AM to 3 PM" becomes `"10:00"` and `"15:00"`), says these fields hold
values rather than sentences, and requires both ends or neither. Validation
now checks the **shape** (`HH:MM`) instead of a string length, so a sentence
fails loudly here rather than quietly breaking the optimizer later.

**This fix is not yet verified.** Capacity ran out before it could be tested.

### One product decision, not a defect

Kiran's "I'd prefer minimal walking, especially steep uphill walks" was
extracted as **`soft`**. On the words alone that is defensible — she said
"prefer".

But `context.md` §2 lists accessibility and walking limits as hard
constraints, and §5.6 gives "walks under 3 km" as an example of one. If
mobility is soft, the optimizer may schedule a steep climb for someone who
told the group they cannot manage it.

This is a judgement call about the product, not a model error, so it is yours:

- **Treat stated mobility limits as hard**, even when phrased as a preference.
  Safer, and matches the spec. Costs some flexibility.
- **Leave it soft**, and let the scoring weigh it. Matches what she said.
