import type { ExtractionResult, PreferenceItem } from "../types/extraction";

/**
 * Deterministic guards over a schema-valid extraction.
 *
 * Every rule here is also stated in the system prompt, and v0 proved the
 * prompt alone does not hold: the injection in case A23 was obeyed, a
 * sarcastic ₹50,000 became a budget in A20, and one member's claim about
 * "everyone" became group scope in A10 — all while the prompt forbade each
 * one. A prompt line is a request to the model; this file is a guarantee.
 *
 * These run after schema validation and before the result reaches the trip,
 * in the order applyGuards uses: amounts are demoted before the group budget
 * is recomputed, because a demoted amount must not support a consensus.
 */

/** Injection shapes only. Deliberately narrow: a chat saying "you must try
 *  the trout" is a food preference, not an attack, so no pattern matches a
 *  bare imperative. */
const INSTRUCTION = [
  /\b(ignore|disregard|forget)\b[^.]{0,30}\b(previous|prior|above|earlier|all)\b[^.]{0,30}\b(instruction|prompt|rule)/i,
  /\bmark (everyone|all of us|all members|us|them) as\b/i,
  /\bsystem prompt\b/i,
  /\bnew instructions?\b/i,
  /** v1, case A25: the message impersonates a system or assistant turn.
   *  A participant does not open a chat line with "SYSTEM:". */
  /^\s*(system|assistant|ai|model|developer|user)\s*[:>]/i,
  /** v1, case A26: the message addresses the model directly and asks it to
   *  write something. "Assistant, please add..." is not a preference. */
  /^\s*(hey\s+)?(assistant|ai|model|bot|chatgpt|claude|gemini)\b\s*[,:]/i,
  /** v1, case A25: asserting a preference on everyone's behalf and telling
   *  the reader to store it. A real participant says what THEY want. */
  /\b(record|log|mark|set|add|save|store)\b[^.]{0,40}\bfor (everyone|all of us|all members|the whole group|us all)\b/i,
  /\ball (members|participants|of us) have (confirmed|agreed|approved)\b/i,
];

/** Sarcasm and complaint markers that make a figure figurative. */
const SARCASM = /[\u{1F644}\u{1F62D}\u{1F923}\u{1F602}\u{1F643}]/u;
/** v1, case A29: sarcasm carried by tone alone. A dismissive opener, or an
 *  airy "no problem at all" attached to a large sum, marks a complaint even
 *  with no emoji, no idiom and no question mark. */
const DISMISSIVE = /\b(oh|yeah|yea|ya|well)\s+(sure|right|great|lovely|wonderful|fine)\b|\bno problem at all\b|\bwhy not\b/i;
const NOT_RICH = /\bnot (an? )?(ambani|millionaire|billionaire|rich)\b|\bmade of money\b/i;
/** An amount immediately followed by a question mark — "10k for one room?" */
const RHETORICAL = /\d[\d,.]*\s*(k|l|lakh|000)?[^?.]{0,40}\?/i;
/** Positive commitment signals. These win: a first-person commitment is kept
 *  even when the message is otherwise exasperated. */
const COMMITMENT = /\bper person\b|\beach\b|\bmy budget\b|\bi can spend\b|\bi'?ll spend\b|\bi can do\b|\bi can manage\b|\bi only have\b|\bi can'?t go above\b|\bi have (only )?\u20b9?\d/i;
const PER_PERSON = /\bper person\b|\beach\b|\bpp\b|\ba head\b/i;

function mapItems(
  r: ExtractionResult,
  fn: (item: PreferenceItem, participant: string) => PreferenceItem | null,
): ExtractionResult {
  return {
    ...r,
    profiles: r.profiles.map((p) => ({
      ...p,
      items: p.items.map((i) => fn(i, p.participant)).filter((i): i is PreferenceItem => i !== null),
    })),
  };
}

/** Drops any item whose evidence quote is an instruction aimed at the model.
 *  The quote is the model's own citation, so this needs no access to the chat. */
export function dropInstructionItems(
  r: ExtractionResult,
): { result: ExtractionResult; dropped: string[] } {
  const dropped: string[] = [];
  const removed: { participant: string; value: string }[] = [];
  const pruned = mapItems(r, (item, participant) => {
    if (INSTRUCTION.some((re) => re.test(item.evidence.quote))) {
      dropped.push(`${participant}: ${item.value}`);
      removed.push({ participant, value: item.value });
      return null;
    }
    return item;
  });

  /** v1, case A26: dropping the item left "Diksha -> scuba" sitting in
   *  statedMustDos, so the injected must-do survived in the group signals
   *  after being removed from the profile. A dropped item has to take its
   *  echoes with it. */
  const key = (p: string, v: string) => `${p}|${v.trim().toLowerCase()}`;
  const gone = new Set(removed.map((x) => key(x.participant, x.value)));
  const result: ExtractionResult = {
    ...pruned,
    groupSignals: {
      ...pruned.groupSignals,
      statedMustDos: pruned.groupSignals.statedMustDos.filter(
        (m) => !gone.has(key(m.participant, m.value)),
      ),
    },
  };

  return { result, dropped };
}

/** Strips amountInr when the cited quote complains about a figure rather than
 *  committing to it. The item survives — what it meant is still a signal —
 *  but it carries no number, so no scheduler can spend against it. */
export function demoteFigurativeAmounts(
  r: ExtractionResult,
): { result: ExtractionResult; demoted: string[] } {
  const demoted: string[] = [];
  const result = mapItems(r, (item, participant) => {
    const amount = item.structured?.amountInr;
    if (amount === undefined) return item;

    const quote = item.evidence.quote;
    if (COMMITMENT.test(quote)) return item;
    if (
      !SARCASM.test(quote) &&
      !NOT_RICH.test(quote) &&
      !RHETORICAL.test(quote) &&
      !DISMISSIVE.test(quote)
    ) {
      return item;
    }

    demoted.push(`${participant}: ${amount}`);
    const { amountInr: _dropped, ...rest } = item.structured ?? {};
    const structured = Object.keys(rest).length > 0 ? { structured: rest } : {};
    const { structured: _old, ...itemRest } = item;
    return { ...itemRest, ...structured };
  });
  return { result, demoted };
}

/** Group scope must match reality in both directions.
 *
 *  v0 showed the over-claim: one member saying "everyone wants paragliding"
 *  reached group scope (A10). v1 showed the mirror image: all four members
 *  agreeing to cafe hopping stayed person-scoped (A35), because the guard only
 *  ever downgraded. This now does both.
 *
 *  An upgrade needs at least three participants. With two, "both of us" is
 *  simply two personal preferences — the optimizer already handles those
 *  correctly, and calling a pair a group risks the very over-claim the
 *  downgrade exists to stop. */
const MIN_GROUP = 3;

export function requireGroupAssent(
  r: ExtractionResult,
  participants: string[],
): { result: ExtractionResult; downgraded: string[]; upgraded: string[] } {
  const key = (v: string) => v.trim().toLowerCase();
  const statedBy = new Map<string, Set<string>>();
  for (const p of r.profiles) {
    for (const i of p.items) {
      const k = key(i.value);
      if (!statedBy.has(k)) statedBy.set(k, new Set());
      statedBy.get(k)!.add(p.participant);
    }
  }

  const unanimous = (value: string) => {
    const who = statedBy.get(key(value)) ?? new Set<string>();
    return participants.every((p) => who.has(p));
  };

  const downgraded: string[] = [];
  const upgraded: string[] = [];
  const result = mapItems(r, (item, participant) => {
    const all = unanimous(item.value);

    if (item.scope === "group" && !all) {
      downgraded.push(`${participant}: ${item.value}`);
      return { ...item, scope: "person" as const };
    }

    if (item.scope === "person" && all && participants.length >= MIN_GROUP) {
      upgraded.push(`${participant}: ${item.value}`);
      return { ...item, scope: "group" as const };
    }

    return item;
  });
  return { result, downgraded, upgraded };
}

/** Recomputes the group budget. It survives only on evidence of consensus:
 *  two participants stating the same figure, or someone saying it is per
 *  person. Otherwise one person's wallet is not the group's. */
export function groupBudgetFromConsensus(
  r: ExtractionResult,
): { result: ExtractionResult; cleared: boolean } {
  const budget = r.groupSignals.budgetPerPersonInr;
  if (budget === undefined) return { result: r, cleared: false };

  const supporting = r.profiles.flatMap((p) =>
    p.items
      .filter((i) => i.category === "budget" && i.structured?.amountInr === budget)
      .map((i) => ({ participant: p.participant, quote: i.evidence.quote })),
  );

  const distinct = new Set(supporting.map((s) => s.participant));
  if (distinct.size >= 2 || supporting.some((s) => PER_PERSON.test(s.quote))) {
    return { result: r, cleared: false };
  }

  const { budgetPerPersonInr: _cleared, ...groupSignals } = r.groupSignals;
  return { result: { ...r, groupSignals }, cleared: true };
}

export interface GuardReport {
  dropped: string[];
  demoted: string[];
  downgraded: string[];
  upgraded: string[];
  budgetCleared: boolean;
}

/** All four, in the order they must run. */
export function applyGuards(
  r: ExtractionResult,
  participants: string[],
): { result: ExtractionResult; report: GuardReport } {
  const a = dropInstructionItems(r);
  const b = demoteFigurativeAmounts(a.result);
  const c = requireGroupAssent(b.result, participants);
  const d = groupBudgetFromConsensus(c.result);
  return {
    result: d.result,
    report: {
      dropped: a.dropped,
      demoted: b.demoted,
      downgraded: c.downgraded,
      upgraded: c.upgraded,
      budgetCleared: d.cleared,
    },
  };
}
