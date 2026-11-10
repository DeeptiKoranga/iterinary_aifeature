import { NextResponse } from "next/server";
import { store, uid, now } from "@/lib/store";
import { getTrip, getPreferences, getMembers, getPlaces } from "@/lib/repo";
import { researchActivities } from "@/lib/pipeline";
import { fail, missing } from "@/lib/http";

// Research makes several grounded calls. Vercel's Hobby plan caps a function at
// 60s; Pro allows more. Keep the declared ceiling at the platform limit.
export const maxDuration = 60;

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const trip = await getTrip(id);
    if (!trip) return missing();

    const prefs = await getPreferences(id);
    const members = await getMembers(id);
    const interests = [
      ...new Set(prefs.flatMap((p) => [...p.pref.interests, ...p.pref.soft_preferences])),
    ];

    const activities = await researchActivities(
      trip.destination,
      interests,
      members.map((m) => m.name),
      id,
    );

    const nameToId = new Map(members.map((m) => [m.name.toLowerCase(), m.id]));

    await store().tx(async (tx) => {
      // Re-running research replaces the previous result set for this trip.
      await tx.query("DELETE FROM places WHERE trip_id = ?", [id]);
      for (const a of activities) {
        const placeId = uid("place");
        const matchIds = a.matches_members
          .map((n) => nameToId.get(n.toLowerCase()))
          .filter((x): x is string => Boolean(x));
        await tx.query(
          `INSERT INTO places (id, trip_id, name, destination, category, description, latitude, longitude,
             estimated_duration_minutes, cost_min, cost_max, currency, verification_status,
             unknown_fields_json, matches_json, shortlisted, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            placeId, id, a.name, a.destination, a.category, a.description,
            a.latitude, a.longitude, a.estimated_duration_minutes,
            a.cost_min, a.cost_max, a.currency || "INR", a.verification_status,
            JSON.stringify(a.unknown_fields), JSON.stringify(matchIds), 0, now(),
          ],
        );
        for (const sct of a.sources) {
          await tx.query(
            "INSERT INTO research_evidence (id, place_id, url, title, snippet, retrieved_at) VALUES (?,?,?,?,?,?)",
            [uid("ev"), placeId, sct.url, sct.title, sct.snippet, now()],
          );
        }
      }
    });

    return NextResponse.json({ count: activities.length, places: await getPlaces(id) });
  } catch (err) {
    return fail(err);
  }
}
