# proxy/

The only place external credentials exist.

The client calls these endpoints; these endpoints call Make.com, Geoapify and
OpenTripMap with the keys attached server-side. The browser never sees a key.

| File | Responsibility | Milestone |
|---|---|---|
| `health.ts` | Proves a secret is readable server-side without exposing it | M0 |
| `ai.ts` | Relays to Make webhooks, attaches the shared secret, validates responses | M5 |
| `places.ts` | Geoapify geocoding + Places, attaches API key | M4 |
| `routes.ts` | Geoapify routing / distance matrix | M7 |

## Deployment target: not yet chosen

Handlers take a standard `Request` and return a standard `Response`, which
Vercel Functions, Netlify Functions and Supabase Edge Functions all accept.
The host can be chosen at M4/M5, when a real API key first needs somewhere to
live, without rewriting anything here.

## Required environment variables

Set these on the host, never in a `.env` that ships to the client:

```
MAKE_EXTRACT_WEBHOOK_URL
MAKE_PERSONALIZE_WEBHOOK_URL
MAKE_SHARED_SECRET
GEOAPIFY_KEY
OPENTRIPMAP_KEY        # optional
```

For local development, put these in `.env.local` and restart `npm run dev`.
`GET /api/health` reports whether the map key and extraction webhook are set,
without returning credentials. A missing map key prevents place discovery and
verification even when the AI webhook works. The app now shows the map error
with a retry action instead of saving an empty recommendation list.

## Make webhook contract

Both scenarios receive the same request shape from `ai.ts`:

| Webhook field | Map to |
|---|---|
| `systemInstruction` | The AI module's system instructions, from this request |
| `input` | The AI module's user message, from this request |
| `schema` | The response JSON schema, when the module accepts a collection |
| `schemaJson` | The same schema as JSON text, when the module needs a text field |
| `model` | The requested model, when supported by the selected module |
| `task` | `extract` for extraction; `recommend` for personalization |
| `promptVersion` | The version of the app prompt used in this request |

Do not replace these with an earlier test chat, fixed instructions, or a
different output schema. The extraction schema separates an item's `category`
from its `strength`: `must_do` belongs in `strength`, not `category`.

The webhook response must be JSON: `{ "ok": true, "result": <AI JSON object> }`.
Extraction's result has `profiles`, `groupSignals`, `conflicts`, and
`mentionedPlaces`; personalization's result has `ranked` and `suggested`.
Return the parsed object, not quoted JSON or the module's entire response
envelope. Report failures as `{ "ok": false, "reason": "..." }`.

To compare an app run with a Make test, inspect the scenario's incoming bundle
and the AI module's mapped inputs from that same run. Verify `promptVersion`,
`systemInstruction`, `input`, and schema together. A successful standalone
scenario test does not establish that the app request used those same values.

## The rule that must not erode

No file under `src/` may import from `proxy/`, and no secret may be given a
`VITE_` prefix. `npm run check:secrets` enforces the second half of that
against the built bundle.


## Free cafe photos

Cafe cards call `POST /api/cafe-photo` with `{ name, lat, lon }` when entering
the viewport. No API key or billing account is required. The endpoint searches
Wikimedia Commons file images by the full venue name, within 1 km of the
existing coordinates. Unrelated results, conflicting GPS data, missing licence
or author metadata and unsafe URLs are rejected. Requests time out after 5 s.
Supplied metadata is displayed as text with source and Creative Commons licence
links; it is never injected as HTML.

While searching, on no match, or on a failed lookup/image, cafe cards show a
one of four bundled CC0 photographs labelled **Representative image**. The selection is stable per venue. A small label opens full source and licence
details on tap. These are not photos of the recommended venues. Credits and
sources are in `public/images/CREDITS.md`.
If the bundled image itself fails, the existing illustrated placeholder remains.
Saved trips use the new photo flow automatically; no recommendations or votes
need to be regenerated. Landmark photos continue to use Wikipedia.

Coverage depends on Commons and is intentionally conservative; not every cafe
has a geotagged Commons photo. Search results stay in component memory and
`/api/cafe-photo` responses use `no-store`.

References: [Commons API](https://commons.wikimedia.org/wiki/Commons:API/MediaWiki),
[image metadata](https://www.mediawiki.org/wiki/API:Imageinfo).
