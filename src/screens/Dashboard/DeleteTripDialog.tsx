import { Button, Modal } from "../../components/primitives";
import type { Trip } from "../../types/domain";

interface DeleteTripDialogProps {
  trip: Trip | null;
  /** What goes with it, so the confirmation is specific rather than vague. */
  carries: { chat: boolean; preferences: boolean; itinerary: boolean };
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Confirming a delete.
 *
 * It says what else goes, because a trip quietly carries the imported chat,
 * everyone's extracted preferences and the built plan. "Are you sure?" does
 * not tell anyone what they are about to lose.
 */
export function DeleteTripDialog({ trip, carries, onCancel, onConfirm }: DeleteTripDialogProps) {
  if (!trip) return null;

  const alsoGoes = [
    carries.chat ? "the imported chat" : null,
    carries.preferences ? "everyone's preferences" : null,
    carries.itinerary ? "the plan you built" : null,
  ].filter((x): x is string => x !== null);

  return (
    <Modal
      open
      onClose={onCancel}
      title={`Delete ${trip.name}?`}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Keep it
          </Button>
          <Button
            onClick={onConfirm}
            className="!bg-warn hover:!bg-[color-mix(in_srgb,var(--color-warn)_82%,black)]"
          >
            Delete the trip
          </Button>
        </>
      }
    >
      <p className="text-body text-ink">
        {alsoGoes.length > 0 ? (
          <>
            This also deletes {formatList(alsoGoes)}.
          </>
        ) : (
          <>This removes the trip and everyone on it.</>
        )}
      </p>
      <p className="mt-2 text-small text-muted-strong">
        It&rsquo;s kept only in this browser, so there&rsquo;s no copy to restore from. This
        can&rsquo;t be undone.
      </p>
    </Modal>
  );
}

function formatList(items: string[]): string {
  if (items.length === 1) return items[0]!;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
