import { db, META_KEYS, type ChatRow, type ExtractionRow, type PlanRow, type JoviDatabase } from "../db";
import type { Trip } from "../../types/domain";

export interface PersistedState {
  trips: Record<string, Trip>;
  tripOrder: string[];
  identity: string | null;
  chats: Record<string, ChatRow>;
  extractions: Record<string, ExtractionRow>;
  plans: Record<string, PlanRow>;
}

function isIdentity(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

/** Removes stored rows whose key is no longer in state. */
async function prune(
  table: { toCollection(): { primaryKeys(): Promise<string[]> }; bulkDelete(keys: string[]): Promise<void> },
  live: Record<string, unknown>,
): Promise<void> {
  const keep = new Set(Object.keys(live));
  const stored = await table.toCollection().primaryKeys();
  const gone = stored.filter((key) => !keep.has(key));
  if (gone.length > 0) await table.bulkDelete(gone);
}

export function makeTripRepo(database: JoviDatabase = db) {
  return {
    async load(): Promise<PersistedState> {
      const [rows, identityRow, orderRow, chatRows] = await Promise.all([
        database.trips.toArray(),
        database.meta.get(META_KEYS.identity),
        database.meta.get(META_KEYS.tripOrder),
        database.chats.toArray(),
      ]);

      const extractionRows = await database.extractions.toArray();
      const extractions: Record<string, ExtractionRow> = {};
      for (const row of extractionRows) extractions[row.tripId] = row;

      const planRows = await database.plans.toArray();
      const plans: Record<string, PlanRow> = {};
      for (const row of planRows) plans[row.tripId] = row;

      const chats: Record<string, ChatRow> = {};
      for (const row of chatRows) chats[row.tripId] = row;

      const trips: Record<string, Trip> = {};
      for (const trip of rows) trips[trip.id] = trip;

      /** Stored order wins, but any trip missing from it is appended rather
       *  than lost — an interrupted write must not hide a trip. */
      const stored = isStringArray(orderRow?.value) ? orderRow.value : [];
      const known = stored.filter((id) => trips[id] !== undefined);
      const missing = rows
        .filter((t) => !known.includes(t.id))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((t) => t.id);

      return {
        trips,
        tripOrder: [...known, ...missing],
        identity: isIdentity(identityRow?.value) ? identityRow.value : null,
        chats,
        extractions,
        plans,
      };
    },

    async save(state: PersistedState): Promise<void> {
      await database.transaction(
        "rw",
        [database.trips, database.meta, database.chats, database.extractions, database.plans],
        async () => {
        /** Each slice is defaulted rather than assumed. One missing key must
         *  not fail the whole write — losing every trip because a newer
         *  slice is absent is far worse than skipping that slice. */
        await database.trips.bulkPut(Object.values(state.trips ?? {}));
        await database.chats.bulkPut(Object.values(state.chats ?? {}));
        await database.extractions.bulkPut(Object.values(state.extractions ?? {}));
        await database.plans.bulkPut(Object.values(state.plans ?? {}));

        const liveIds = new Set(Object.keys(state.trips ?? {}));
        const storedIds = await database.trips.toCollection().primaryKeys();
        const removed = storedIds.filter((id) => !liveIds.has(id));
        if (removed.length > 0) await database.trips.bulkDelete(removed);

        /** Every table is pruned, not just trips and chats.
         *
         *  Deleting a trip has to delete what was derived from it —
         *  extracted preferences carry people's work hours, dietary needs and
         *  mobility limits. Leaving those behind would mean "delete" quietly
         *  meant "hide". */
        await prune(database.chats, state.chats ?? {});
        await prune(database.extractions, state.extractions ?? {});
        await prune(database.plans, state.plans ?? {});

        await database.meta.bulkPut([
          { key: META_KEYS.identity, value: state.identity },
          { key: META_KEYS.tripOrder, value: state.tripOrder },
        ]);
      });
    },

    async clear(): Promise<void> {
      await database.transaction(
        "rw",
        [database.trips, database.meta, database.chats, database.extractions, database.plans],
        async () => {
        await database.trips.clear();
        await database.meta.clear();
        await database.chats.clear();
        await database.extractions.clear();
        await database.plans.clear();
      });
    },
  };
}

export type TripRepo = ReturnType<typeof makeTripRepo>;
export const tripRepo = makeTripRepo();
