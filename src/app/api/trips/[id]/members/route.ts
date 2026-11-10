import { NextResponse } from "next/server";
import { store, uid, now } from "@/lib/store";
import { getTrip } from "@/lib/repo";
import { extractPreference } from "@/lib/pipeline";
import { fail, bad, missing } from "@/lib/http";

export const maxDuration = 60;

/** Joins a member and extracts their free-text preferences in one step. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!(await getTrip(id))) return missing();

    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const text = String(body.text ?? "").trim();
    if (!name) return bad("A name is required.");
    if (!text) return bad("Say what this person wants from the trip.");

    const memberId = uid("member");
    await store().query(
      "INSERT INTO trip_members (id, trip_id, name, role, created_at) VALUES (?,?,?,?,?)",
      [memberId, id, name, body.role === "organizer" ? "organizer" : "member", now()],
    );

    let pref;
    try {
      pref = await extractPreference(memberId, name, text, id);
    } catch (err) {
      // The member row is kept. Saved state survives a failed AI step (API rule).
      return fail(err);
    }

    await store().query(
      `INSERT INTO preferences
         (id, trip_id, member_id, raw_text, extracted_json, confirmed, is_private, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      [uid("pref"), id, memberId, text, JSON.stringify(pref), 0, body.is_private ? 1 : 0, now()],
    );

    return NextResponse.json({ member_id: memberId, name, extracted: pref });
  } catch (err) {
    return fail(err);
  }
}
