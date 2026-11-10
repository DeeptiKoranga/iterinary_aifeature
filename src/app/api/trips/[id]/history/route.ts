import { NextResponse } from "next/server";
import { getTrip, getVersions } from "@/lib/repo";
import { missing } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!(await getTrip(id))) return missing();
  return NextResponse.json({
    versions: (await getVersions(id)).map((v) => ({
      version: v.version,
      summary: v.summary,
      created_at: v.created_at,
      validation: JSON.parse(v.validation_json),
      itinerary: JSON.parse(v.itinerary_json),
    })),
  });
}
