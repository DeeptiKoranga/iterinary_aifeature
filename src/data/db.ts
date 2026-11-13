import Dexie, { type EntityTable } from "dexie";
import type { Trip } from "../types/domain";
import type { ParsedChat } from "../whatsapp/parser";
import type { Place, RejectedName } from "../types/place";
import type { ExtractionResult } from "../types/extraction";
import type { VerifiedRecommendations } from "../types/recommendation";
import type { Logistics, FixedBooking } from "../types/logistics";
import type { Itinerary } from "../types/itinerary";

export interface MetaRow {
  key: string;
  value: unknown;
}

/** An imported WhatsApp export, one per trip. */
export interface ChatRow {
  tripId: string;
  fileName: string;
  importedAt: number;
  chat: ParsedChat;
}

/** Discovered candidates for one destination. Cached because place data does
 *  not move, and because a cached destination is what keeps a live demo
 *  working when the daily quota runs out. */
export interface PlaceCacheRow {
  key: string;
  destinationKey: string;
  fetchedAt: number;
  places: Place[];
  rejected: RejectedName[];
}

export interface ExtractionRow {
  tripId: string;
  createdAt: number;
  promptVersion: string;
  result: ExtractionResult;
  /** Items the user removed, by stable key, so a re-import does not bring
   *  back something they deliberately deleted. */
  removed: string[];
  lockedBy: string[];
  /** True when the model was unreachable and a saved example was used. The
   *  UI says so; this makes it survive a reload. */
  fromFallback?: boolean;
}

/** Everything downstream of the chat for one trip. Persisted because losing
 *  it on reload would mean paying for the AI calls again — and because a demo
 *  that forgets its own recommendations is not a demo. */
export interface PlanRow {
  tripId: string;
  updatedAt: number;
  recommendations?: VerifiedRecommendations;
  votes?: Record<string, string>;
  mustDos?: string[];
  logistics?: Logistics;
  bookings?: FixedBooking[];
  itinerary?: Itinerary;
}

export class JoviDatabase extends Dexie {
  trips!: EntityTable<Trip, "id">;
  meta!: EntityTable<MetaRow, "key">;
  chats!: EntityTable<ChatRow, "tripId">;
  placeCache!: EntityTable<PlaceCacheRow, "key">;
  extractions!: EntityTable<ExtractionRow, "tripId">;
  plans!: EntityTable<PlanRow, "tripId">;

  constructor(name = "jovi") {
    super(name);

    this.version(1).stores({
      trips: "id, phase, updatedAt",
      meta: "key",
    });

    /** v2 adds imported chats. Existing trips are untouched — this is the
     *  migration path the schema was versioned for. */
    this.version(2).stores({
      trips: "id, phase, updatedAt",
      meta: "key",
      chats: "tripId, importedAt",
    });

    /** v3 adds the discovered-place cache. */
    this.version(3).stores({
      trips: "id, phase, updatedAt",
      meta: "key",
      chats: "tripId, importedAt",
      placeCache: "key, destinationKey, fetchedAt",
    });

    /** v4 adds extracted preferences. */
    this.version(4).stores({
      trips: "id, phase, updatedAt",
      meta: "key",
      chats: "tripId, importedAt",
      placeCache: "key, destinationKey, fetchedAt",
      extractions: "tripId, createdAt",
    });

    /** v5 adds recommendations, votes, logistics and the built itinerary. */
    this.version(5).stores({
      trips: "id, phase, updatedAt",
      meta: "key",
      chats: "tripId, importedAt",
      placeCache: "key, destinationKey, fetchedAt",
      extractions: "tripId, createdAt",
      plans: "tripId, updatedAt",
    });
  }
}

export const db = new JoviDatabase();

export const META_KEYS = {
  /** The name this browser belongs to. Replaces the old host/member switch;
   *  the "role" key from earlier versions is simply ignored. */
  identity: "identity",
  tripOrder: "tripOrder",
} as const;
