import { Button, Modal } from "../../components/primitives";
import type { PlanDiff } from "../../optimizer/costs";

interface ReoptimisePreviewProps {
  open: boolean;
  diff: PlanDiff | null;
  busy: boolean;
  onKeep: () => void;
  onApply: () => void;
}

/** Shows what would change before anything does. The optimizer is free and
 *  deterministic, so this preview costs nothing and always matches what
 *  applying it will produce. */
export function ReoptimisePreview({ open, diff, busy, onKeep, onApply }: ReoptimisePreviewProps) {
  const nothingChanges =
    diff !== null &&
    diff.added.length === 0 &&
    diff.removed.length === 0 &&
    diff.moved.length === 0 &&
    diff.travelMinAfter === diff.travelMinBefore;

  return (
    <Modal
      open={open}
      onClose={onKeep}
      title="Another way to do it"
      footer={
        <>
          <Button variant="secondary" onClick={onKeep}>
            Keep what I have
          </Button>
          <Button onClick={onApply} disabled={busy || diff === null || nothingChanges}>
            Use this instead
          </Button>
        </>
      }
    >
      {busy || diff === null ? (
        <p className="text-body text-muted-strong">Working out the alternative…</p>
      ) : nothingChanges ? (
        <p className="text-body text-ink">
          Your current plan is already the best this can do with what you&rsquo;ve chosen.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Compare label="Travelling" before={`${diff.travelMinBefore} min`} after={`${diff.travelMinAfter} min`} better={diff.travelMinAfter < diff.travelMinBefore} />
            <Compare label="Route" before={`${diff.distanceBefore} km`} after={`${diff.distanceAfter} km`} better={diff.distanceAfter < diff.distanceBefore} />
            <Compare
              label="Each"
              before={`₹${diff.costBefore.toLocaleString("en-IN")}`}
              after={`₹${diff.costAfter.toLocaleString("en-IN")}`}
              better={diff.costAfter <= diff.costBefore}
            />
          </div>

          <ul className="mt-5 flex flex-col gap-1.5">
            {diff.moved.map((m) => (
              <li key={m.name} className="text-small text-ink">
                {m.name} moves to {m.to}
              </li>
            ))}
            {diff.added.map((n) => (
              <li key={n} className="text-small text-ink">
                {n} comes in
              </li>
            ))}
            {diff.removed.map((n) => (
              <li key={n} className="text-small text-muted-strong">
                {n} drops out
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

function Compare({
  label,
  before,
  after,
  better,
}: {
  label: string;
  before: string;
  after: string;
  better: boolean;
}) {
  return (
    <div className="rounded-[20px] border border-line bg-ivory p-4">
      <p className="label-eyebrow">{label}</p>
      <p className="mt-1 text-small text-muted-strong line-through">{before}</p>
      <p className={`text-body font-semibold ${better ? "text-accent" : "text-warn"}`}>{after}</p>
    </div>
  );
}
