import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import {
  getTrip, getMembers, getPreferences, getPlaces, getSources,
  getLatestVersion, getVersions, aiRunStats,
} from "@/lib/repo";
import { fail, missing, bad } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const trip = await getTrip(id);
    if (!trip) return missing();

    const places = await getPlaces(id);
    const sources = await getSources(places.map((p) => p.id));
    const latest = await getLatestVersion(id);

    return NextResponse.json({
      trip: { ...trip, clarifications: JSON.parse(trip.clarifications_json) },
      members: await getMembers(id),
      preferences: await getPreferences(id),
      places: places.map((p) => ({
        ...p,
        unknown_fields: JSON.parse(p.unknown_fields_json),
        matches_members: JSON.parse(p.matches_json),
        sources: sources[p.id] ?? [],
      })),
      itinerary: latest
        ? {
            version: latest.version,
            ...JSON.parse(latest.itinerary_json),
            validation: JSON.parse(latest.validation_json),
            reconciliation: latest.reconciliation_json ? JSON.parse(latest.reconciliation_json) : null,
            summary: latest.summary,
            created_at: latest.created_at,
          }
        : null,
      version_count: (await getVersions(id)).length,
      usage: await aiRunStats(id),
    });
  } catch (err) {
    return fail(err);
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!(await getTrip(id))) return missing();
    const body = await req.json();
    const fields = ["duration_days", "group_size", "budget_total", "travel_pace", "start_date"] as const;
    const sets: string[] = [];
    const vals: unknown[] = [];
    for (const f of fields) {
      if (f in body) { sets.push(`${f} = ?`); vals.push(body[f]); }
    }
    if (!sets.length) return bad("Nothing to update.");
    await store().query(`UPDATE trips SET ${sets.join(", ")} WHERE id = ?`, [...vals, id]);
    return NextResponse.json({ ok: true, trip: await getTrip(id) });
  } catch (err) {
    return fail(err);
  }
}
