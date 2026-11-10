import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getTrip, getLatestVersion, saveVersion } from "@/lib/repo";
import { fail, bad, missing } from "@/lib/http";

/** Apply or reject a pending change request. Applying creates a NEW version. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string; rid: string }> }) {
  try {
    const { id, rid } = await ctx.params;
    if (!getTrip(id)) return missing();

    const body = await req.json();
    const action = body.action === "apply" ? "apply" : body.action === "reject" ? "reject" : null;
    if (!action) return bad("action must be 'apply' or 'reject'.");

    const cr = db()
      .prepare("SELECT * FROM change_requests WHERE id = ? AND trip_id = ?")
      .get(rid, id) as
      | { id: string; status: string; proposed_json: string; validation_json: string; diff_json: string; instruction: string }
      | undefined;
    if (!cr) return missing("Change request not found.");
    if (cr.status !== "pending") return bad(`This change was already ${cr.status}.`);

    if (action === "reject") {
      db().prepare("UPDATE change_requests SET status = 'rejected' WHERE id = ?").run(rid);
      return NextResponse.json({ ok: true, status: "rejected" });
    }

    const proposed = JSON.parse(cr.proposed_json);
    const prev = getLatestVersion(id);
    const row = saveVersion({
      tripId: id,
      draft: proposed.draft,
      validated: proposed.validated,
      validation: JSON.parse(cr.validation_json),
      reconciliation: prev?.reconciliation_json ? JSON.parse(prev.reconciliation_json) : null,
      summary: `Revision applied: ${cr.instruction}`,
    });
    db().prepare("UPDATE change_requests SET status = 'applied' WHERE id = ?").run(rid);

    return NextResponse.json({ ok: true, status: "applied", version: row.version });
  } catch (err) {
    return fail(err);
  }
}
