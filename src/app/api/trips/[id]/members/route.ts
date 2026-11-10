import { NextResponse } from "next/server";
import { db, uid, now } from "@/lib/db";
import { getTrip } from "@/lib/repo";
import { extractPreference } from "@/lib/pipeline";
import { fail, bad, missing } from "@/lib/http";

/** Joins a member and extracts their free-text preferences in one step. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!getTrip(id)) return missing();

    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const text = String(body.text ?? "").trim();
    if (!name) return bad("A name is required.");
    if (!text) return bad("Say what this person wants from the trip.");

    const memberId = uid("member");
    db()
      .prepare("INSERT INTO trip_members (id, trip_id, name, role, created_at) VALUES (?,?,?,?,?)")
      .run(memberId, id, name, body.role === "organizer" ? "organizer" : "member", now());

    let pref;
    try {
      pref = await extractPreference(memberId, name, text, id);
    } catch (err) {
      // The member is kept. Saved state survives a failed AI step (API rule).
      return fail(err);
    }

    db()
      .prepare(
        `INSERT INTO preferences (id, trip_id, member_id, raw_text, extracted_json, confirmed, is_private, created_at)
         VALUES (?,?,?,?,?,?,?,?)`,
      )
      .run(uid("pref"), id, memberId, text, JSON.stringify(pref), 0, body.is_private ? 1 : 0, now());

    return NextResponse.json({ member_id: memberId, name, extracted: pref });
  } catch (err) {
    return fail(err);
  }
}
