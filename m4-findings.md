# M4 findings — place discovery

**Date:** 2026-11-11 · **Evidence:** live Geoapify calls, ~25 credits of 3,000/day
**Reproduce:** `node --env-file=.env scripts/benchmark-places.mjs`

## Summary

Geoapify works. **Category-based place discovery does not** — not for Indian
destinations, and not in a way better categories or a wider radius can fix.

This affects Decision #3 and needs your call before I build anything.

## 1. Density passes the gate

Gate was ≥5 places, ≥3 cafés, ≥3 activities per destination. All three pass:

| Destination | Places | Activities | Cafés |
|---|---|---|---|
| Mussoorie | 17 | 15 | 14 |
| Hyderabad | 19 | 6 | 12 |
| Goa (Panaji) | 15 | 13 | 20 |

## 2. But the results are not trip material

What `tourism.attraction` / `tourism.sights` actually returned:

- **Mussoorie** — "View point of Katapathar Bar", "Zila karagar" (the district
  jail), "Emperor Ashoka Edicts", "14 R(S)", "Tree planted by Mary, Princess of
  Wales in 1906", "Children", "Ghandi"
- **Hyderabad** — "Dr B.R Ambedhkar", "Jhansi rani Laxmi Bhai statue", "Amar
  Jyothi Amar Jawan", "Ambedkar Statue", "Kacheguda Railway Station"
- **Goa** — "Termite Hill", "Surrounding Cross", "Laterite Ruins",
  "Inspectorate of Factories and Boilers, Institute of Safety, Occupational
  Health and Environment"

Not one famous attraction appeared for any city. No Kempty Falls, no Lal Tibba,
no Charminar, no Golconda Fort, no Baga Beach, no Basilica of Bom Jesus.

Also: opening hours are almost entirely absent (0–3 of 20 per query), and
duplicates are common ("Cafe Coffee Day" twice, "Moazzam Jahi Market" twice).

## 3. The attractions exist — they are just not categorised as attractions

Geocoding by name finds every one of them, with accurate coordinates:

| Query | Result |
|---|---|
| Kempty Falls | found (30.4904, 78.0396) |
| Lal Tibba | found (30.4667, 78.0951) |
| Company Garden Mussoorie | found (30.4608, 78.0520) |
| George Everest | found (30.4562, 78.0284) |
| Charminar | found (17.3616, 78.4746) |
| Golconda Fort | found (17.3834, 78.4011) |
| Basilica of Bom Jesus | found (15.5007, 73.9117) |
| Dudhsagar Falls | found (15.3156, 74.3142) |
| Baga Beach | found (15.5574, 73.7510) |

A reverse check confirms the cause: querying a 300 m circle around Kempty, Lal
Tibba and George Everest Peak returns them under **no category at all**.

**Diagnosis.** OpenStreetMap tagging in India is dominated by statues,
memorials and administrative features. The landmarks tourists actually visit
are present in the geocoder but carry no usable `tourism.*` tag. This is a data
property, not a query bug — `tourism`, `tourism.attraction` and `tourism.sights`
were all tried, at 12 km and 25 km.

## 4. One category family does work

Cafés came back genuinely usable, because commercial POIs are well tagged:

- **Goa** — Bodega, Bombay Coffee Roasters, Ederra Cafe, Creek Cafe
- **Mussoorie** — Cafe Coffee Day, Midway Cafe, Snow View

So the failure is specific to **attractions**, not to Geoapify or to categories
in general.

## 5. What this says about OpenTripMap

OpenTripMap is built on the same OpenStreetMap/Wikidata tagging, so it inherits
the same defect, and its public site still fails TLS. **Recommendation: drop
it.** Nothing in this evidence suggests a second OSM-derived source would fix
an OSM tagging problem. I have not spent a key on benchmarking it; say the word
if you still want that on record.

## 6. Proposed change — needs your approval

Use each source where the evidence says it is strong, instead of one source for
everything:

| Candidate source | Used for | Why |
|---|---|---|
| **Places named in the WhatsApp chat** | Seed candidates | Free, highest signal. The sample chat names Kempty Falls, Mall Road, George Everest, Landour — all geocode cleanly |
| **Geoapify category search** | Cafés, restaurants | Demonstrably good for commercial POIs |
| **LLM-proposed names → Geoapify geocoding** | Attractions, activities | Fills the gap category search cannot. The geocoder is the validator: any name that does not resolve is dropped |

**What stays unchanged:** still two LLM calls per trip (extraction, then one
combined propose-and-personalise call). Coordinates, distances and travel times
still come only from Geoapify — never from a model. The optimizer stays
deterministic. Schema validation still gates every AI response.

**What changes:** the LLM proposes candidate *names*; it does not invent
*places*, because an unresolvable name is discarded. Cost is ~1 geocoding
credit per proposed name, roughly 20–25 credits per new destination, against a
3,000/day quota.

**The honest risk:** a model can propose a plausible-sounding place that also
geocodes to something real but wrong — a street with a similar name, say. The
mitigation is to require the resolved result to sit within the destination's
radius and to surface the resolved address in the UI, so a bad match is visible
rather than silent.

### Alternatives if you would rather not do this

- **Accept category results as they are.** Honest, zero new design — but the
  demo recommends a district jail.
- **Curated fallback lists per demo destination.** Reliable for Mussoorie,
  Hyderabad and Goa, but abandons open destination input, which was a product
  requirement.
- **Add a third data source** (Wikidata/Wikipedia geosearch). Avoids the LLM
  for discovery, but adds a vendor and more integration surface.

---

## 7. Outcome — approved and built

Approved 2026-11-11. Implemented and verified live.

### Coverage after the change

| Destination | Cafés (category) | Named places resolved |
|---|---|---|
| Mussoorie | 14 | 7 of 8 |
| Hyderabad | 14 | 5 of 5 |
| Goa | 20 | 5 of 5 |

Hyderabad now returns Charminar, Golconda Fort, Chowmahalla Palace, Hussain
Sagar and Salar Jung Museum — none of which category search found. Goa returns
Basilica of Bom Jesus, Baga Beach, Dudhsagar Falls, Fort Aguada and Anjuna
Beach.

### The predicted risk occurred, and is now guarded

§6 warned that a plausible name could geocode to something real but wrong. On
the first live run it did, twice:

- `"Kempty Falls"` → **"Kempty APHC"**, a primary health centre
- `"Landour"` → **"Landour Community hospital"**

Both are genuinely near the destination, so the distance check could not catch
them. The guard had to be whether the returned name is the thing that was
asked for. `proxy/_shared/nameMatch.ts` now scores word overlap between query
and result and penalises facility words that were not asked for.

After the guard:

- `"Kempty Falls"` → **"Kempty waterfall"**
- `"Landour"` → **"Landour Bakehouse"**
- `"Company Garden Mussoorie"` → **rejected**, "no confident match"

The rejection matters as much as the corrections: the system now declines
rather than quietly returning the wrong place, and says so in the UI.

### Wikipedia geosearch tested as an alternative (2026-11-12)

Before settling Task 2 I tested whether a non-LLM source could supply
attraction names, which would have let Task 2 stay a pure ranking step.
Wikipedia's geosearch API is free, keyless, and ranks by notability rather
than OSM tags — a plausible fix.

It is not one. 10 km radius, 40 results per destination:

- **Mussoorie** — does return Kempty Falls, Landour, Happy Valley, Kasmanda
  Palace and the Wildlife Sanctuary. Also Woodstock School, Wynberg Allen
  School, Unison World School, DIT University, IMS Unison University, the
  Lal Bahadur Shastri National Academy of Administration, an assembly
  constituency and a battle.
- **Hyderabad** — metro stations, bus stations, Osmania Medical College, the
  Insurance Regulatory and Development Authority, and a list of localities.
  **No Charminar. No Golconda Fort.** Both are within the radius.
- **Goa** — the Goa Public Service Commission, a polytechnic, a children's
  library, an assembly constituency. Some genuine finds (Fontainhas, Adil
  Shah Palace, Our Lady of the Immaculate Conception).

The defect is structural: geosearch ranks by **distance**, and Wikipedia
notability is not visit-worthiness. A medical college has an article; so does
a metro station. Charminar loses to whatever happens to be nearer.

**Conclusion.** Every geodatabase tested answers "what is here", and none
answers "what is worth visiting". That second question is world knowledge.
It is the one thing a language model genuinely has and a places API does not
— which is what finally settles the Task 2 design.

### Still open

- Opening hours remain largely absent from Geoapify for these destinations.
  The optimizer must treat an activity with unknown hours as flexible and say
  so, rather than inventing a window.
- OpenTripMap was not benchmarked. It derives from the same OSM tagging, so it
  would inherit the same defect. Recorded as a rejected alternative.
