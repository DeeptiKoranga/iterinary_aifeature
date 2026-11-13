import type { ExtractionResult, PreferenceItem } from "../types/extraction";

/** Deterministic aggregation of individual profiles into a group view.
 *
 *  No model is involved. Everything here is set logic over what Task 1
 *  extracted — which is both cheaper and more defensible than asking a model
 *  to summarise its own output.
 */

export interface OwnedItem extends PreferenceItem {
  participant: string;
}

/** A stable key for an item, used for removal and de-duplication. */
export function itemKey(participant: string, item: PreferenceItem): string {
  return `${participant}|${item.category}|${item.value.toLowerCase().trim()}`;
}

/** Drops repeats of the same item for the same person. The model sometimes
 *  emits one twice when a point is made in two messages, and a list that
 *  shows "Shopping at Mall Road" twice reads as a bug to the user. */
function dedupe(items: OwnedItem[]): OwnedItem[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const key = itemKey(i.participant, i);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function allItems(result: ExtractionResult): OwnedItem[] {
  return dedupe(
    result.profiles.flatMap((p) =>
      p.items.map((item) => ({ ...item, participant: p.participant })),
    ),
  );
}

export function itemsFor(result: ExtractionResult, participant: string): PreferenceItem[] {
  return result.profiles.find((p) => p.participant === participant)?.items ?? [];
}

/** Every hard constraint, from anyone. These are what the optimizer must
 *  protect, so they are listed in full rather than summarised. */
export function hardConstraints(result: ExtractionResult): OwnedItem[] {
  return allItems(result).filter((i) => i.strength === "hard");
}

export function mustDos(result: ExtractionResult): OwnedItem[] {
  return allItems(result).filter((i) => i.strength === "must_do");
}

function normalise(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
}

/** Interests more than one person expressed. Matching is by overlapping
 *  words rather than exact string equality, because two people rarely phrase
 *  the same wish identically. */
export function sharedInterests(result: ExtractionResult): { value: string; participants: string[] }[] {
  const interests = allItems(result).filter(
    (i) => i.category === "interest" && i.strength !== "hard",
  );

  const groups: { words: Set<string>; value: string; participants: Set<string> }[] = [];

  for (const item of interests) {
    const words = new Set(normalise(item.value).split(" ").filter((w) => w.length > 3));
    if (words.size === 0) continue;

    const match = groups.find((g) => [...words].some((w) => g.words.has(w)));
    if (match) {
      match.participants.add(item.participant);
      for (const w of words) match.words.add(w);
    } else {
      groups.push({ words, value: item.value, participants: new Set([item.participant]) });
    }
  }

  return groups
    .filter((g) => g.participants.size > 1)
    .map((g) => ({ value: g.value, participants: [...g.participants].sort() }))
    .sort((a, b) => b.participants.length - a.participants.length);
}

/** Where one person's hard constraint rules out something another wants.
 *  Presented as a difference to plan around, not a problem — the group can
 *  split up, and the optimizer handles that. */
export function differences(result: ExtractionResult): {
  topic: string;
  blockedBy: string;
  wantedBy: string[];
}[] {
  const hard = hardConstraints(result).filter((i) => i.category === "avoidance");
  const wants = allItems(result).filter((i) => i.strength !== "hard");

  const out: { topic: string; blockedBy: string; wantedBy: string[] }[] = [];

  for (const constraint of hard) {
    const words = normalise(constraint.value)
      .split(" ")
      .filter((w) => w.length > 4);
    if (words.length === 0) continue;

    const wantedBy = [
      ...new Set(
        wants
          .filter(
            (w) =>
              w.participant !== constraint.participant &&
              words.some((word) => normalise(w.value).includes(word)),
          )
          .map((w) => w.participant),
      ),
    ].sort();

    if (wantedBy.length > 0) {
      out.push({ topic: constraint.value, blockedBy: constraint.participant, wantedBy });
    }
  }

  return out;
}

export function groupBudgetInr(result: ExtractionResult): number | null {
  if (result.groupSignals.budgetPerPersonInr !== undefined) {
    return result.groupSignals.budgetPerPersonInr;
  }
  const amounts = allItems(result)
    .map((i) => i.structured?.amountInr)
    .filter((n): n is number => typeof n === "number");

  return amounts.length > 0 ? Math.min(...amounts) : null;
}

/** The compact profile sent to Task 2. Deliberately small: the model needs
 *  the shape of the group's wishes, not every quote. */
export function withoutRemovedItems(result: ExtractionResult, removed: string[]): ExtractionResult {
  const keys = new Set(removed);
  const removedBudget = result.profiles.some((p) => p.items.some(
    (i) => i.category === "budget" && keys.has(itemKey(p.participant, i)),
  ));
  const { budgetPerPersonInr: _budget, ...signalsWithoutBudget } = result.groupSignals;
  return {
    ...result,
    groupSignals: removedBudget ? signalsWithoutBudget : result.groupSignals,
    profiles: result.profiles.map((p) => ({
      ...p, items: p.items.filter((i) => !keys.has(itemKey(p.participant, i))),
    })),
  };
}

export function compactProfile(result: ExtractionResult, removed: string[] = []): unknown {
  result = withoutRemovedItems(result, removed);
  return {
    hardConstraints: hardConstraints(result).map((i) => ({
      participant: i.participant,
      category: i.category,
      value: i.value,
    })),
    mustDos: mustDos(result).map((i) => ({ participant: i.participant, value: i.value })),
    interests: allItems(result)
      .filter((i) => i.category === "interest" && i.strength === "soft")
      .map((i) => ({ participant: i.participant, value: i.value })),
    pace: allItems(result)
      .filter((i) => i.category === "pace")
      .map((i) => ({ participant: i.participant, value: i.value })),
    budgetPerPersonInr: groupBudgetInr(result),
  };
}
