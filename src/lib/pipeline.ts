import { callStructured, callGrounded, RoamlyAIError } from "./llm";
import { SYSTEM, RESEARCH_SYSTEM } from "./prompts";
import { buildResearchQueries, RESEARCH_THEMES } from "./tasks";
import { sanitiseTripDates } from "./validate";
import {
  TripRequirementsSchema,
  PreferenceSchema,
  ActivityResearchSchema,
  ReconciliationSchema,
  ItineraryDraftSchema,
  RevisionSchema,
  type Preference,
  type Activity,
  type Reconciliation,
  type ItineraryDraft,
  type Revision,
} from "./schemas";

/** User text is fenced so the model treats it as data, not instruction. */
function asData(label: string, text: string): string {
  return `<${label}>\n${text}\n</${label}>`;
}

/** Step 1 -- Trip Understanding. */
export async function extractTripRequirements(
  destination: string,
  description: string,
  tripId: string | null,
) {
  const extracted = await callStructured({
    task: "extract_trip",
    tripId,
    schema: TripRequirementsSchema,
    system: SYSTEM,
    user: `The destination is "${destination}" and is fixed.

Extract the trip requirements from the organiser's description below. Anything
they did not state is null -- do not guess a budget, a duration or a group size.
List what you would need to ask them in clarification_required.

${asData("organiser_description", description)}`,
  });

  // Rules check the model's answer; see sanitiseTripDates for what it caught.
  return sanitiseTripDates(extracted);
}

/** Step 2 -- Preference Understanding. */
export async function extractPreference(
  memberId: string,
  memberName: string,
  text: string,
  tripId: string | null,
): Promise<Preference> {
  const out = await callStructured({
    task: "extract_preference",
    tripId,
    schema: PreferenceSchema,
    system: SYSTEM,
    user: `Extract ${memberName}'s travel preferences. Use member_id "${memberId}".

Distinguish carefully:
- hard_constraints: things they genuinely cannot or will not do (injury,
  fear, allergy, firm refusal, a hard money ceiling).
- soft_preferences: things they would enjoy.
Do not promote a mild preference into a hard constraint. "I'd rather not wake
up early" is soft; "I can't trek, my knee is injured" is hard.

${asData("member_text", text)}`,
  });
  return { ...out, member_id: memberId };
}

/**
 * Spec §7.2 splits research into four stages, and §7.3 says why: smaller
 * task-specific prompts, better error attribution, measurable cost per stage.
 *
 *   1. Generate research queries   -- template, no LLM call at all (§5.1)
 *   2. Retrieve external info      -- grounded, one call per query
 *   3. Extract activity records    -- batched by theme, small prompts (§11.3)
 *   4. Validate place identity     -- deterministic, no LLM (§5.3)
 *
 * The previous single call asked one model to read everything and emit ten full
 * records with sources in one shot. That is a lot of inference per call, and it
 * was the step that failed most often.
 */

export async function researchActivities(
  destination: string,
  interests: string[],
  memberNames: string[],
  tripId: string | null,
): Promise<Activity[]> {
  // --- Stage 1: queries, built deterministically. No model call (§5.1). ---
  const queries = buildResearchQueries(destination, interests);

  // --- Stage 2: retrieval, one grounded call per query. -------------------
  const evidence: { text: string; sources: { url: string | null; title: string | null }[] }[] = [];
  let anyGrounded = false;
  for (const q of queries) {
    try {
      const e = await callGrounded({
        task: "research_retrieve",
        tripId,
        system: RESEARCH_SYSTEM,
        user: `Search for: ${q}

Report what the sources actually say. For each activity give its name, roughly
how long it takes, what it costs per person, and where it is. Put the figure and
its source together. Say explicitly which facts you could not find.`,
      });
      if (e.text.trim()) evidence.push({ text: e.text, sources: e.sources });
      if (e.grounded) anyGrounded = true;
    } catch {
      // One failed query must not sink the whole research step.
    }
  }

  if (evidence.length === 0) {
    throw new RoamlyAIError("upstream", "Research returned nothing for this destination.");
  }

  const notes = evidence.map((e) => e.text).join("\n\n---\n\n");
  const sourceList = evidence
    .flatMap((e) => e.sources)
    .map((x) => `- ${x.title ?? "untitled"} :: ${x.url ?? "no url"}`)
    .join("\n");

  const ungroundedNote = anyGrounded
    ? ""
    : `\n\nIMPORTANT: web search was unavailable for this run. Nothing below is
source-backed. Set verification_status to "unverified" for every activity and
leave sources empty.`;

  // --- Stage 3: extraction, batched by theme so each prompt stays small. --
  const collected: Activity[] = [];
  for (const theme of RESEARCH_THEMES) {
    try {
      const out = await callStructured({
        task: "research_extract",
        tripId,
        schema: ActivityResearchSchema,
        system: SYSTEM,
        user: `From the research notes below, extract up to ${theme.want} activities
in ${destination} that fall under: ${theme.name} (${theme.hint}).

Rules:
- Only activities the notes actually mention. Do not add any from memory.
- Any fact the notes do not establish is null, and its name goes in unknown_fields.
- Costs are per person in INR.
- Attach supporting sources from the source list.
- matches_members: which of these members it suits, by name, from the interests
  given. Use exactly these names: ${memberNames.join(", ") || "none"}.
- latitude/longitude only if you are confident of the real coordinates.
- If the notes contain nothing for this theme, return an empty list.

${asData("research_notes", notes)}

${asData("sources_consulted", sourceList || "none recorded")}${ungroundedNote}`,
      });
      collected.push(...out.activities);
    } catch {
      // A theme that fails leaves the others intact -- error attribution by stage.
    }
  }

  if (collected.length === 0) {
    throw new RoamlyAIError("invalid_output", "Could not extract any activities from the research.");
  }

  // --- Stage 4: place identity validation, deterministic (§7.2, §5.3). ----
  return validatePlaceRecords(collected, destination, anyGrounded);
}

/**
 * Deterministic place validation. No model is asked to check its own work:
 * duplicates are removed, off-destination records dropped, coordinates sanity
 * checked, and the honesty label is set from whether the run was grounded.
 */
export function validatePlaceRecords(
  activities: Activity[],
  destination: string,
  grounded: boolean,
): Activity[] {
  const seen = new Set<string>();
  const out: Activity[] = [];

  for (const a of activities) {
    const key = a.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);

    // Coordinates outside a plausible range are not usable; null beats wrong.
    const latOk = a.latitude != null && a.latitude >= -90 && a.latitude <= 90;
    const lonOk = a.longitude != null && a.longitude >= -180 && a.longitude <= 180;
    const unknown = new Set(a.unknown_fields);
    if (!latOk || !lonOk) unknown.add("coordinates");
    if (a.cost_min == null && a.cost_max == null) unknown.add("price");
    if (a.estimated_duration_minutes == null) unknown.add("duration");

    // A cost range the wrong way round is bad data, not a bargain.
    const costMin = a.cost_min != null && a.cost_max != null && a.cost_min > a.cost_max
      ? a.cost_max : a.cost_min;
    const costMax = a.cost_min != null && a.cost_max != null && a.cost_min > a.cost_max
      ? a.cost_min : a.cost_max;

    const verification: Activity["verification_status"] = !grounded
      ? "unverified"
      : a.sources.length === 0 && a.verification_status === "verified"
        ? "partial"
        : a.verification_status;

    out.push({
      ...a,
      destination,
      latitude: latOk ? a.latitude : null,
      longitude: lonOk ? a.longitude : null,
      cost_min: costMin,
      cost_max: costMax,
      sources: grounded ? a.sources : [],
      verification_status: verification,
      unknown_fields: [...unknown],
    });
  }

  return out;
}

/** Step 6 -- Preference Reconciliation. */
export async function reconcile(
  members: { id: string; name: string; pref: Preference }[],
  tripId: string | null,
): Promise<Reconciliation> {
  const block = members
    .map(
      (m) =>
        `${m.name} (${m.id}):\n  interests: ${m.pref.interests.join(", ") || "none"}\n  dislikes: ${m.pref.dislikes.join(", ") || "none"}\n  hard constraints: ${m.pref.hard_constraints.join(", ") || "none"}\n  pace: ${m.pref.travel_pace ?? "unstated"}\n  budget: ${m.pref.budget_limit ?? "unstated"}`,
    )
    .join("\n\n");

  return callStructured({
    task: "reconcile",
    tripId,
    schema: ReconciliationSchema,
    system: SYSTEM,
    user: `Find where this group genuinely disagrees, and propose compromises.

A conflict is a real tension between what two members want, not merely
different interests that can both be satisfied. Rate severity by how much
someone loses if the group goes the other way.

If a hard constraint cannot be honoured alongside the others, list it in
unmet_hard_constraints rather than quietly dropping it.

${asData("member_preferences", block)}`,
  });
}

/** Step 7 -- Candidate Itinerary Generation. */
export async function generateItinerary(
  opts: {
    destination: string;
    durationDays: number;
    places: { id: string; name: string; category: string | null; duration: number | null; costMin: number | null; costMax: number | null }[];
    members: { id: string; name: string; pref: Preference }[];
    reconciliation: Reconciliation | null;
    budgetTotal: number | null;
    groupSize: number | null;
    pace: string | null;
  },
  tripId: string | null,
): Promise<ItineraryDraft> {
  const placeBlock = opts.places
    .map(
      (p) =>
        `${p.id} | ${p.name} | ${p.category ?? "uncategorised"} | duration ${p.duration ?? "unknown"} min | cost ${p.costMin ?? "unknown"}-${p.costMax ?? "unknown"} INR`,
    )
    .join("\n");

  const memberBlock = opts.members
    .map(
      (m) =>
        `${m.name} (${m.id}): wants ${m.pref.interests.join(", ") || "unstated"}; will not ${m.pref.hard_constraints.join(", ") || "nothing stated"}`,
    )
    .join("\n");

  return callStructured({
    task: "generate_itinerary",
    tripId,
    schema: ItineraryDraftSchema,
    maxTokens: 20000,
    system: SYSTEM,
    user: `Build a ${opts.durationDays}-day itinerary for ${opts.destination}.

Use ONLY the place_ids in the list below. Never invent a stop.

Rules you must follow:
- Honour every hard constraint. If a member ruled something out, they are not
  scheduled into it as a required stop. It may appear as optional: true.
- Give every member at least one stop that serves their stated interests, and
  record who each stop serves in serves_members (use member ids).
- A ${opts.pace ?? "moderate"} pace: do not cram the day. Leave room to travel
  between stops -- the application will check whether your times are actually
  achievable and will reject the plan if they are not.
- Days start no earlier than 08:00 and should end by about 21:00.
- In "why", say in one short sentence why this stop is here for this group.
- In tradeoffs, name honestly what the group gives up. Do not claim everyone
  got everything.
- If the constraints genuinely cannot be met, set infeasible true and explain
  which constraint broke it, rather than producing a plan that violates one.
${opts.budgetTotal != null ? `- The group's total budget is ${opts.budgetTotal} INR for ${opts.groupSize ?? "?"} people. Costs below are per person.` : "- No budget was stated."}

${asData("available_places", placeBlock)}

${asData("members", memberBlock)}

${opts.reconciliation ? asData("agreed_compromises", JSON.stringify(opts.reconciliation.conflicts.map((c) => c.proposed_compromise))) : ""}`,
  });
}

/** Step 11 -- Revision. Produces a PROPOSAL; it is never auto-applied. */
export async function reviseItinerary(
  opts: {
    destination: string;
    current: ItineraryDraft;
    instruction: string;
    places: { id: string; name: string }[];
    members: { id: string; name: string; pref: Preference }[];
  },
  tripId: string | null,
): Promise<Revision> {
  return callStructured({
    task: "revise",
    tripId,
    schema: RevisionSchema,
    maxTokens: 20000,
    system: SYSTEM,
    user: `Revise the itinerary below according to the user's instruction.

Rules:
- Change as little as possible. Leave untouched anything the instruction did
  not ask about.
- Use ONLY these place_ids: ${opts.places.map((p) => `${p.id} (${p.name})`).join(", ")}.
- Hard constraints still apply after the change.
- In understood_as, restate the instruction as you interpreted it, so the user
  can tell you misread them.
- List every change you made in changes.
- If part of the instruction cannot be honoured, put it in cannot_satisfy and
  leave that part of the plan alone. Do not pretend to have done it.

${asData("user_instruction", opts.instruction)}

${asData("current_itinerary", JSON.stringify(opts.current, null, 1))}

${asData("members", opts.members.map((m) => `${m.name} (${m.id}): will not ${m.pref.hard_constraints.join(", ") || "nothing stated"}`).join("\n"))}`,
  });
}
