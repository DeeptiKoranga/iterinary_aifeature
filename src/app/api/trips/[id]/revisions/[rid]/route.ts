import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { getTrip, getLatestVersion, saveVersion } from "@/lib/repo";
import { fail, bad, missing } from "@/lib/http";

/** Apply or reject a pending change request. Applying creates a NEW version. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string; rid: string }> }) {
  try {
    const { id, rid } = await ctx.params;
    if (!(await getTrip(id))) return missing();

    const body = await req.json();
    const action = body.action === "apply" ? "apply" : body.action === "reject" ? "reject" : null;
    if (!action) return bad("action must be 'apply' or 'reject'.");

    const rows = await store().query<{
      id: string; status: string; proposed_json: string;
      validation_json: string; diff_json: string; instruction: string;
    }>("SELECT * FROM change_requests WHERE id = ? AND trip_id = ?", [rid, id]);
    const cr = rows[0];
    if (!cr) return missing("Change request not found.");
    if (cr.status !== "pending") return bad(`This change was already ${cr.status}.`);

    if (action === "reject") {
      await store().query("UPDATE change_requests SET status = 'rejected' WHERE id = ?", [rid]);
      return NextResponse.json({ ok: true, status: "rejected" });
    }

    const proposed = JSON.parse(cr.proposed_json);
    const prev = await getLatestVersion(id);
    const row = await saveVersion({
      tripId: id,
      draft: proposed.draft,
      validated: proposed.validated,
      validation: JSON.parse(cr.validation_json),
      reconciliation: prev?.reconciliation_json ? JSON.parse(prev.reconciliation_json) : null,
      summary: `Revision applied: ${cr.instruction}`,
    });
    await store().query("UPDATE change_requests SET status = 'applied' WHERE id = ?", [rid]);

    return NextResponse.json({ ok: true, status: "applied", version: row.version });
  } catch (err) {
    return fail(err);
  }
}
