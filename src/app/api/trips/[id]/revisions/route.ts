import { NextResponse } from "next/server";
import { store, uid, now } from "@/lib/store";
import { getTrip, getPreferences, getPlaces, getLatestVersion } from "@/lib/repo";
import { reviseItinerary } from "@/lib/pipeline";
import { validateItinerary, type PlaceRecord } from "@/lib/validate";
import { fail, bad, missing } from "@/lib/http";

export const maxDuration = 60;

/**
 * Propose a revision. This NEVER mutates the itinerary -- it stores a pending
 * change request for the user to preview and approve (spec: human approval
 * required for consequential changes; ADR-10).
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const trip = await getTrip(id);
    if (!trip) return missing();

    const body = await req.json();
    const instruction = String(body.instruction ?? "").trim();
    if (!instruction) return bad("Say what you want changed.");

    const latest = await getLatestVersion(id);
    if (!latest) return bad("Generate an itinerary first.");

    const { draft } = JSON.parse(latest.itinerary_json);
    const pool = await getPlaces(id);
    const prefs = await getPreferences(id);
    const members = prefs.map((p) => ({ id: p.member_id, name: p.member_name, pref: p.pref }));

    const revision = await reviseItinerary(
      { destination: trip.destination, current: draft, instruction, places: pool.map((p) => ({ id: p.id, name: p.name })), members },
      id,
    );

    const records: PlaceRecord[] = pool;
    const { itinerary, validation } = validateItinerary(revision.itinerary, records, {
      budget_total: trip.budget_total,
      group_size: trip.group_size,
      preferences: members.map((m) => ({ member_id: m.id, member_name: m.name, pref: m.pref })),
    });

    const crId = uid("chg");
    await store().query(
      `INSERT INTO change_requests
         (id, trip_id, from_version, instruction, proposed_json, validation_json, diff_json, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        crId, id, latest.version, instruction,
        JSON.stringify({ draft: revision.itinerary, validated: itinerary }),
        JSON.stringify(validation),
        JSON.stringify({
          understood_as: revision.understood_as,
          changes: revision.changes,
          cannot_satisfy: revision.cannot_satisfy,
        }),
        "pending", now(),
      ],
    );

    return NextResponse.json({
      change_request_id: crId,
      understood_as: revision.understood_as,
      changes: revision.changes,
      cannot_satisfy: revision.cannot_satisfy,
      proposed: { draft: revision.itinerary, validated: itinerary },
      validation,
      from_version: latest.version,
    });
  } catch (err) {
    return fail(err);
  }
}
