import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { getTrip, getPlaces, getSources } from "@/lib/repo";
import { fail, bad, missing } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!(await getTrip(id))) return missing();
  const places = await getPlaces(id);
  const sources = await getSources(places.map((p) => p.id));
  return NextResponse.json({
    places: places.map((p) => ({ ...p, sources: sources[p.id] ?? [] })),
  });
}

/** Shortlist or un-shortlist a researched activity. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!(await getTrip(id))) return missing();
    const body = await req.json();
    if (!body.place_id) return bad("place_id is required.");
    await store().query("UPDATE places SET shortlisted = ? WHERE id = ? AND trip_id = ?", [
      body.shortlisted ? 1 : 0,
      body.place_id,
      id,
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
