import { NextResponse } from "next/server";
import { db, uid, now } from "@/lib/db";
import { extractTripRequirements } from "@/lib/pipeline";
import { fail, bad } from "@/lib/http";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const destination = String(body.destination ?? "").trim();
    const description = String(body.description ?? "").trim();
    if (!destination) return bad("A destination is required.");
    if (!description) return bad("Describe the trip in your own words.");

    const id = uid("trip");
    const req_ = await extractTripRequirements(destination, description, id);

    db()
      .prepare(
        `INSERT INTO trips (id, destination, raw_description, start_date, duration_days, group_size,
           budget_total, currency, travel_pace, clarifications_json, status, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        id,
        destination,
        description,
        req_.start_date,
        req_.duration_days,
        req_.group_size,
        req_.budget_total,
        req_.currency || "INR",
        req_.travel_pace,
        JSON.stringify(req_.clarification_required),
        "setup",
        now(),
      );

    return NextResponse.json({ trip_id: id, extracted: req_ });
  } catch (err) {
    return fail(err);
  }
}
