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

## The rule that must not erode

No file under `src/` may import from `proxy/`, and no secret may be given a
`VITE_` prefix. `npm run check:secrets` enforces the second half of that
against the built bundle.
