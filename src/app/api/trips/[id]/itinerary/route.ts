import { NextResponse } from "next/server";
import { getTrip, getPreferences, getPlaces, getLatestVersion, saveVersion } from "@/lib/repo";
import { reconcile, generateItinerary, reviseItinerary } from "@/lib/pipeline";
import { validateItinerary, type PlaceRecord } from "@/lib/validate";
import { fail, bad, missing } from "@/lib/http";
import type { ItineraryDraft, Reconciliation } from "@/lib/schemas";

export const maxDuration = 60;

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!(await getTrip(id))) return missing();
  const latest = await getLatestVersion(id);
  if (!latest) return NextResponse.json({ itinerary: null });
  return NextResponse.json({
    version: latest.version,
    ...JSON.parse(latest.itinerary_json),
    validation: JSON.parse(latest.validation_json),
    reconciliation: latest.reconciliation_json ? JSON.parse(latest.reconciliation_json) : null,
  });
}

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const trip = await getTrip(id);
    if (!trip) return missing();

    const prefs = await getPreferences(id);
    if (prefs.length === 0) return bad("Add at least one member's preferences first.");

    const shortlisted = await getPlaces(id, true);
    const pool = shortlisted.length > 0 ? shortlisted : await getPlaces(id);
    if (pool.length === 0) return bad("Research activities before generating an itinerary.");

    const duration = trip.duration_days ?? 3;
    const members = prefs.map((p) => ({ id: p.member_id, name: p.member_name, pref: p.pref }));

    // Step 6 -- reconcile the group before planning.
    let reconciliation: Reconciliation | null = null;
    try {
      reconciliation = await reconcile(members, id);
    } catch {
      // Reconciliation is advisory; planning still proceeds without it.
      reconciliation = null;
    }

    const placeArgs = pool.map((p) => ({
      id: p.id, name: p.name, category: p.category,
      duration: p.estimated_duration_minutes, costMin: p.cost_min, costMax: p.cost_max,
    }));

    let draft: ItineraryDraft = await generateItinerary(
      {
        destination: trip.destination,
        durationDays: duration,
        places: placeArgs,
        members,
        reconciliation,
        budgetTotal: trip.budget_total,
        groupSize: trip.group_size,
        pace: trip.travel_pace,
      },
      id,
    );

    const records: PlaceRecord[] = pool;
    let { itinerary, validation } = validateItinerary(draft, records, {
      budget_total: trip.budget_total,
      group_size: trip.group_size,
      preferences: members.map((m) => ({ member_id: m.id, member_name: m.name, pref: m.pref })),
    });

    // Step 8 of the scheduling algorithm: repair an infeasible schedule once by
    // handing the model the deterministic failures it has to fix. If the repair
    // still does not validate, we surface the infeasibility rather than hide it.
    let repairAttempted = false;
    if (validation.validation_status === "infeasible" && !draft.infeasible) {
      repairAttempted = true;
      const blocking = validation.issues.filter((i) => i.severity === "blocking");
      try {
        const repair = await reviseItinerary(
          {
            destination: trip.destination,
            current: draft,
            instruction:
              "The schedule failed validation. Fix exactly these problems and change nothing else:\n" +
              blocking.map((b) => `- ${b.message}`).join("\n") +
              "\nIf a problem cannot be fixed with the available places, say so in cannot_satisfy.",
            places: pool.map((p) => ({ id: p.id, name: p.name })),
            members,
          },
          id,
        );
        const rev = validateItinerary(repair.itinerary, records, {
          budget_total: trip.budget_total,
          group_size: trip.group_size,
          preferences: members.map((m) => ({ member_id: m.id, member_name: m.name, pref: m.pref })),
        });
        // Keep the repair only if it is genuinely better.
        if (rev.validation.issues.filter((i) => i.severity === "blocking").length < blocking.length) {
          draft = repair.itinerary;
          itinerary = rev.itinerary;
          validation = rev.validation;
        }
      } catch {
        // Repair is best-effort.
      }
    }

    const row = await saveVersion({
      tripId: id,
      draft,
      validated: itinerary,
      validation,
      reconciliation,
      summary: repairAttempted ? "Generated, then repaired once after validation." : "Generated.",
    });

    return NextResponse.json({
      version: row.version,
      draft,
      validated: itinerary,
      validation,
      reconciliation,
      repair_attempted: repairAttempted,
    });
  } catch (err) {
    return fail(err);
  }
}
