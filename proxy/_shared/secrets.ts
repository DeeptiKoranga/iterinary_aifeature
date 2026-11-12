/** Server-side secret access.
 *
 *  Every external credential is read here and nowhere else. Nothing under
 *  src/ may import this file, and no secret may be exposed through a VITE_*
 *  variable — Vite inlines those into the client bundle, which is public.
 *
 *  Deployment target is still open (see README). These handlers use the Web
 *  Fetch API's Request/Response, which Vercel, Netlify and Supabase Edge
 *  Functions all accept, so the choice can be deferred without rework.
 */

export interface Secrets {
  makeExtractUrl: string;
  makePersonalizeUrl: string;
  makeSharedSecret: string;
  geoapifyKey: string;
  openTripMapKey?: string;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export function loadSecrets(): Secrets {
  const otm = process.env["OPENTRIPMAP_KEY"];
  return {
    makeExtractUrl: required("MAKE_EXTRACT_WEBHOOK_URL"),
    makePersonalizeUrl: required("MAKE_PERSONALIZE_WEBHOOK_URL"),
    makeSharedSecret: required("MAKE_SHARED_SECRET"),
    geoapifyKey: required("GEOAPIFY_KEY"),
    ...(otm ? { openTripMapKey: otm } : {}),
  };
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
