import { useEffect, useState } from "react";
import { all, summary, type AiEvent } from "../../ai/telemetry";

/**
 * What the AI layer actually did this session.
 *
 * Exists so the two-calls-per-trip claim can be checked rather than taken on
 * trust — and so a cache hit or a fallback is visible instead of silent.
 */
export function TelemetryPanel() {
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  const s = summary();
  const events: readonly AiEvent[] = all();
  void tick;

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-24 left-4 z-30 rounded-full border border-line bg-paper px-3 py-1.5 text-micro text-muted-strong shadow-[var(--shadow-rest)] sm:bottom-6"
      >
        {s.requests} AI {s.requests === 1 ? "call" : "calls"}
      </button>
    );
  }

  return (
    <div className="fixed bottom-24 left-4 z-40 w-[300px] rounded-[var(--radius-card)] border border-line bg-paper p-4 shadow-[var(--shadow-lift)] sm:bottom-6">
      <div className="flex items-center justify-between">
        <h2 className="label-eyebrow">AI this session</h2>
        <button onClick={() => setOpen(false)} className="text-small text-muted-strong">
          Close
        </button>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
        <Row label="Calls made" value={String(s.requests)} />
        <Row label="Served from cache" value={String(s.cacheHits)} />
        <Row label="Tokens in" value={s.inputTokens.toLocaleString("en-IN")} />
        <Row label="Tokens out" value={s.outputTokens.toLocaleString("en-IN")} />
        <Row label="Failed" value={String(s.failures)} />
        <Row label="Rejected" value={String(s.invalid)} />
        <Row label="Saved example used" value={String(s.fallbacks)} />
      </dl>

      {events.length > 0 && (
        <ul className="mt-3 flex max-h-40 flex-col gap-1 overflow-y-auto border-t border-line pt-3">
          {[...events].reverse().map((e, i) => (
            <li key={`${e.at}-${i}`} className="flex justify-between gap-2 text-micro">
              <span className="text-ink">{e.task}</span>
              <span
                className={
                  e.outcome === "success"
                    ? "text-accent"
                    : e.outcome === "cache_hit"
                      ? "text-muted-strong"
                      : "text-warn"
                }
              >
                {e.outcome.replace("_", " ")} · {(e.ms / 1000).toFixed(1)}s
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 text-micro text-muted-strong">
        Voting, routing, scheduling and itinerary edits never call a model.
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-micro text-muted-strong">{label}</dt>
      <dd className="text-body font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}
