import { NextResponse } from "next/server";
import { db, uid, now } from "@/lib/db";
import { getTrip, getPreferences, getMembers, getPlaces } from "@/lib/repo";
import { researchActivities } from "@/lib/pipeline";
import { fail, missing } from "@/lib/http";

export const maxDuration = 300;

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const trip = getTrip(id);
    if (!trip) return missing();

    const prefs = getPreferences(id);
    const members = getMembers(id);
    const interests = [...new Set(prefs.flatMap((p) => [...p.pref.interests, ...p.pref.soft_preferences]))];

    const activities = await researchActivities(
      trip.destination,
      interests,
      members.map((m) => m.name),
      id,
    );

    const nameToId = new Map(members.map((m) => [m.name.toLowerCase(), m.id]));
    const insertPlace = db().prepare(
      `INSERT INTO places (id, trip_id, name, destination, category, description, latitude, longitude,
        estimated_duration_minutes, cost_min, cost_max, currency, verification_status,
        unknown_fields_json, matches_json, shortlisted, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    );
    const insertSource = db().prepare(
      "INSERT INTO research_evidence (id, place_id, url, title, snippet, retrieved_at) VALUES (?,?,?,?,?,?)",
    );

    db().transaction(() => {
      // Re-running research replaces the previous result set for this trip.
      db().prepare("DELETE FROM places WHERE trip_id = ?").run(id);
      for (const a of activities) {
        const placeId = uid("place");
        const matchIds = a.matches_members
          .map((n) => nameToId.get(n.toLowerCase()))
          .filter((x): x is string => Boolean(x));
        insertPlace.run(
          placeId, id, a.name, a.destination, a.category, a.description,
          a.latitude, a.longitude, a.estimated_duration_minutes,
          a.cost_min, a.cost_max, a.currency || "INR", a.verification_status,
          JSON.stringify(a.unknown_fields), JSON.stringify(matchIds), 0, now(),
        );
        for (const s of a.sources) {
          insertSource.run(uid("ev"), placeId, s.url, s.title, s.snippet, now());
        }
      }
    })();

    return NextResponse.json({ count: activities.length, places: getPlaces(id) });
  } catch (err) {
    return fail(err);
  }
}
