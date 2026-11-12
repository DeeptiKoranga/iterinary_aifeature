import type { PastTrip, Role, Trip, TripPhase, Destination } from "../types/domain";
import type { ChatRow, ExtractionRow, PlanRow } from "../data/db";
import type { ExtractionResult } from "../types/extraction";
import type { VerifiedRecommendations } from "../types/recommendation";
import type { Logistics, FixedBooking } from "../types/logistics";
import type { Itinerary } from "../types/itinerary";

/** Where the user is. A trip's own `phase` decides which screen renders once
 *  a trip is open, so view holds only the dashboard/trip distinction. */
export type View = { kind: "dashboard" } | { kind: "trip"; tripId: string };

export interface AppState {
  /** False until IndexedDB has been read. Nothing persists before then, so a
   *  slow first paint cannot overwrite stored trips with an empty state. */
  hydrated: boolean;
  role: Role;
  view: View;
  trips: Record<string, Trip>;
  /** Most recently updated first. */
  tripOrder: string[];
  pastTrips: PastTrip[];
  /** Imported WhatsApp exports, keyed by trip id. */
  chats: Record<string, ChatRow>;
  /** Extracted preferences, keyed by trip id. */
  extractions: Record<string, ExtractionRow>;
  /** Verified recommendations, keyed by trip id. Not persisted — they are
   *  rebuilt from the place cache and the AI cache. */
  recommendations: Record<string, VerifiedRecommendations>;
  /** `tripId|placeId` → vote. */
  votes: Record<string, Vote>;
  /** `tripId|placeId` keys the current user marked must-do. */
  mustDos: string[];
  logistics: Record<string, Logistics>;
  bookings: Record<string, FixedBooking[]>;
  itineraries: Record<string, Itinerary>;
}

export type Vote = "in" | "maybe" | "skip";

export type Action =
  | {
      type: "hydrated";
      trips: Record<string, Trip>;
      tripOrder: string[];
      role: Role;
      chats: Record<string, ChatRow>;
      extractions: Record<string, ExtractionRow>;
      plans: Record<string, PlanRow>;
    }
  | { type: "role/toggled" }
  | { type: "view/dashboard" }
  | { type: "view/trip"; tripId: string }
  | {
      type: "trip/created";
      trip: Trip;
    }
  | { type: "trip/destinationResolved"; tripId: string; destination: Destination; imageUrl: string }
  | { type: "trip/phaseSet"; tripId: string; phase: TripPhase }
  | { type: "trip/whatsappLinkSet"; tripId: string; link: string }
  | { type: "trip/participantAdded"; tripId: string; name: string }
  | { type: "chat/imported"; tripId: string; row: ChatRow }
  | { type: "chat/cleared"; tripId: string }
  | {
      type: "extraction/stored";
      tripId: string;
      promptVersion: string;
      result: ExtractionResult;
      fromFallback?: boolean;
    }
  | { type: "extraction/itemRemoved"; tripId: string; key: string }
  | { type: "extraction/itemAdded"; tripId: string; participant: string; item: ExtractionResult["profiles"][number]["items"][number] }
  | { type: "extraction/lockToggled"; tripId: string; participant: string }
  | { type: "recommendations/stored"; tripId: string; result: VerifiedRecommendations }
  | { type: "vote/cast"; tripId: string; placeId: string; vote: Vote }
  | { type: "mustDo/toggled"; tripId: string; placeId: string }
  | { type: "logistics/set"; tripId: string; logistics: Logistics; bookings: FixedBooking[] }
  | { type: "itinerary/built"; tripId: string; itinerary: Itinerary };
