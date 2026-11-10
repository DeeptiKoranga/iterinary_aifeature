import { NextResponse } from "next/server";
import { store, uid, now } from "@/lib/store";
import { extractTripRequirements } from "@/lib/pipeline";
import { fail, bad } from "@/lib/http";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const destination = String(body.destination ?? "").trim();
    const description = String(body.description ?? "").trim();
    if (!destination) return bad("A destination is required.");
    if (!description) return bad("Describe the trip in your own words.");

    const id = uid("trip");
    const extracted = await extractTripRequirements(destination, description, id);

    await store().query(
      `INSERT INTO trips (id, destination, raw_description, start_date, duration_days, group_size,
         budget_total, currency, travel_pace, clarifications_json, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        destination,
        description,
        extracted.start_date,
        extracted.duration_days,
        extracted.group_size,
        extracted.budget_total,
        extracted.currency || "INR",
        extracted.travel_pace,
        JSON.stringify(extracted.clarification_required),
        "setup",
        now(),
      ],
    );

    return NextResponse.json({ trip_id: id, extracted });
  } catch (err) {
    return fail(err);
  }
}
