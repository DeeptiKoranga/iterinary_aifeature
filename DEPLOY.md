# Deploying Roamly to Vercel

The app runs on SQLite locally and on Postgres in production. Nothing above
`src/lib/store/` knows the difference — the backend is chosen by whether
`DATABASE_URL` is set.

## 1. Create a Supabase database

Free tier, no card.

1. <https://supabase.com> → **New project**. Choose a region near you and set a
   database password (save it).
2. Wait for provisioning (~2 minutes).
3. **Project Settings → Database → Connection string**.
4. Open the **Transaction pooler** tab, port `6543`. **Not** the direct
   connection — serverless functions open many short-lived connections and
   would exhaust a direct connection limit.
5. Copy it and substitute your password for `[YOUR-PASSWORD]`.

It looks like:

```
postgresql://postgres.abcdefgh:PASSWORD@aws-0-ap-south-1.pooler.supabase.com:6543/postgres
```

Tables are created automatically on first request. No migration step.

## 2. Get a Gemini API key

<https://aistudio.google.com> → **Get API key**. Free, no card.

Extra keys from other Google accounts are worth adding: quota is metered per
account *and* per model, and web-search grounding has its own separate daily
cap.

## 3. Import the project into Vercel

1. <https://vercel.com> → **Add New → Project**.
2. Import `DeeptiKoranga/iterinary_aifeature`.
3. **Root Directory**: leave as the repository root — `package.json` is there.
4. Framework preset: Next.js (detected automatically).
5. **Production Branch**: set to `roamly-prototype`, or merge the PR to `main`
   first and leave it as `main`.

## 4. Environment variables

Add these under **Settings → Environment Variables**, for all environments:

| Name | Value |
|---|---|
| `DATABASE_URL` | the Supabase **pooler** string from step 1 |
| `GEMINI_API_KEY` | your Google AI Studio key |
| `LLM_PROVIDER` | `gemini` |
| `GEMINI_API_KEYS` | *optional* — extra keys, comma separated |

Then **Deploy**.

## 5. Check it worked

- Open the deployment URL; the landing page should render.
- Create a trip. If it succeeds, both the database and the model are wired up.
- Supabase **Table Editor** should now show the `trips` row.

## Known constraints

**Function timeout.** Vercel's Hobby plan caps a serverless function at 60
seconds; routes declare `maxDuration = 60`. Research makes several grounded
calls and can approach that on a slow free-tier day. If research times out,
either retry (results are saved per stage) or upgrade the plan.

**Free-tier rate limits.** Gemini's free tier returns 429 and 503 under load.
The app retries with backoff and walks a model chain, then a key chain, before
giving up. A spent web-search quota degrades honestly: research still runs, and
every activity is marked `unverified` with no sources, rather than inventing
confidence it does not have.

**Native module.** `better-sqlite3` is an *optional* dependency and is loaded
lazily, so a deployment that uses Postgres never touches it and cannot fail to
build on it.
