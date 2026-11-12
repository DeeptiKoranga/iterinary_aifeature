import { toMinutes } from "../../optimizer/time";
import type { ItineraryDay, ScheduledItem } from "../../types/itinerary";

const START = toMinutes("08:00");
const END = toMinutes("21:00");
const PX_PER_MIN = 0.9;

const KIND_STYLE: Record<ScheduledItem["kind"], string> = {
  activity: "bg-sage text-forest border-accent/30",
  travel: "bg-[color-mix(in_srgb,var(--color-line)_45%,transparent)] text-muted-strong border-transparent",
  meal: "bg-[color-mix(in_srgb,var(--color-sage)_55%,transparent)] text-forest border-transparent",
  free: "bg-transparent text-muted-strong border-dashed border-line",
  booking: "bg-warn-soft text-warn border-warn/35",
  work: "bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,rgba(24,48,39,.07)_5px,rgba(24,48,39,.07)_10px)] text-muted-strong border-line",
};

interface EveryoneViewProps {
  day: ItineraryDay;
  participants: string[];
}

/**
 * Four time-aligned columns, one per person.
 *
 * This is the view that makes the group's shape visible: who is together,
 * who is working, and where the day splits. It stays horizontally scrollable
 * on a narrow screen rather than reflowing, because losing the shared time
 * axis would lose the whole point.
 */
export function EveryoneView({ day, participants }: EveryoneViewProps) {
  const hours: number[] = [];
  for (let m = START; m <= END; m += 60) hours.push(m);

  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-[640px] gap-2">
        <div className="w-12 shrink-0 pt-8">
          {hours.map((m) => (
            <div
              key={m}
              style={{ height: 60 * PX_PER_MIN }}
              className="text-right text-micro text-muted-strong"
            >
              {String(Math.floor(m / 60)).padStart(2, "0")}:00
            </div>
          ))}
        </div>

        {participants.map((name) => {
          const items = day.items.filter((i) => i.participants.includes(name));
          return (
            <div key={name} className="min-w-[132px] flex-1">
              <p className="pb-2 text-center text-small font-semibold text-ink">{name}</p>
              <div
                className="relative rounded-[12px] border border-line bg-paper"
                style={{ height: (END - START) * PX_PER_MIN }}
              >
                {hours.map((m) => (
                  <div
                    key={m}
                    className="absolute inset-x-0 border-t border-line/60"
                    style={{ top: (m - START) * PX_PER_MIN }}
                    aria-hidden="true"
                  />
                ))}

                {items.map((item) => {
                  const top = (toMinutes(item.start) - START) * PX_PER_MIN;
                  const height = Math.max(
                    14,
                    (toMinutes(item.end) - toMinutes(item.start)) * PX_PER_MIN,
                  );
                  return (
                    <div
                      key={`${name}-${item.id}`}
                      title={`${item.start}–${item.end} ${item.title}`}
                      className={`absolute inset-x-1 overflow-hidden rounded-[8px] border px-1.5 py-0.5 text-[11px] leading-tight ${KIND_STYLE[item.kind]}`}
                      style={{ top, height }}
                    >
                      {item.title}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
