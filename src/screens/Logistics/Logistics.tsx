import { useState } from "react";
import { Button, Card, Input, Pill } from "../../components/primitives";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import { datesBetween } from "../../optimizer/time";
import type { FixedBooking, Logistics as LogisticsData, Transport } from "../../types/logistics";
import type { Trip } from "../../types/domain";

const TRANSPORT: { id: Transport; label: string; note: string }[] = [
  { id: "cab", label: "Private cab", note: "Easiest with a group" },
  { id: "walk_taxi", label: "Walk and taxi", note: "Cheaper, more flexible" },
  { id: "public", label: "Public transport", note: "Cheapest, slowest" },
];

const BUDGETS = [4000, 6000, 8000, 12000];

interface LogisticsProps {
  trip: Trip;
  initial: LogisticsData;
  bookings: FixedBooking[];
  onGenerate: (logistics: LogisticsData, bookings: FixedBooking[]) => void;
}

export function Logistics({ trip, initial, bookings, onGenerate }: LogisticsProps) {
  const [data, setData] = useState<LogisticsData>(initial);
  const [list, setList] = useState<FixedBooking[]>(bookings);

  const days = datesBetween(data.arrivalDate, data.departureDate);
  const valid =
    days.length > 0 &&
    data.accommodation !== null &&
    Boolean(data.arrivalTime) &&
    Boolean(data.departureTime);

  function set<K extends keyof LogisticsData>(key: K, value: LogisticsData[K]) {
    setData((d) => ({ ...d, [key]: value }));
  }

  return (
    <>
      <ScreenShell hasStickyBar>
        <JourneyProgress current="plan" />

        <h1 className="mt-10 text-h1 font-bold tracking-[-0.022em]">The practical bits</h1>
        <p className="mt-2 max-w-[56ch] text-body text-muted-strong">
          When you arrive, when you leave, and where you&rsquo;re staying. Everything gets
          planned around these.
        </p>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <Card className="p-[var(--spacing-card)]">
            <h2 className="label-eyebrow">Getting there and back</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Input
                label="Arrive on"
                type="date"
                value={data.arrivalDate}
                onChange={(e) => set("arrivalDate", e.target.value)}
              />
              <Input
                label="Arrive at"
                type="time"
                value={data.arrivalTime}
                onChange={(e) => set("arrivalTime", e.target.value)}
              />
              <Input
                label="Leave on"
                type="date"
                value={data.departureDate}
                onChange={(e) => set("departureDate", e.target.value)}
              />
              <Input
                label="Leave at"
                type="time"
                value={data.departureTime}
                onChange={(e) => set("departureTime", e.target.value)}
              />
            </div>
            <p className="mt-4 text-small text-muted-strong">
              {days.length > 0
                ? `${days.length} ${days.length === 1 ? "day" : "days"} to plan`
                : "Leave date needs to be on or after the arrival date"}
            </p>
          </Card>

          <Card className="p-[var(--spacing-card)]">
            <h2 className="label-eyebrow">Where you&rsquo;re staying</h2>
            <p className="mt-3 text-body text-ink">
              {data.accommodation?.name ?? trip.destination.name}
            </p>
            <p className="mt-1 text-small text-muted-strong">
              Everything is measured from here. Using the centre of{" "}
              {trip.destination.name} for now.
            </p>

            <h2 className="label-eyebrow mt-6">Getting around</h2>
            <div className="mt-3 flex flex-col gap-2">
              {TRANSPORT.map((t) => (
                <button
                  key={t.id}
                  onClick={() => set("transport", t.id)}
                  className={`flex items-center justify-between rounded-[var(--radius-control)] border px-4 py-3 text-left transition-colors duration-150 ${
                    data.transport === t.id
                      ? "border-accent bg-sage/40"
                      : "border-line hover:border-accent"
                  }`}
                >
                  <span className="text-body text-ink">{t.label}</span>
                  <span className="text-small text-muted-strong">{t.note}</span>
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-[var(--spacing-card)]">
            <h2 className="label-eyebrow">Budget each</h2>
            <p className="mt-1 text-small text-muted-strong">
              Activities and local travel. Not the hotel or getting here.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {BUDGETS.map((b) => (
                <button
                  key={b}
                  onClick={() => set("budgetPerPersonInr", b)}
                  className={`rounded-full px-4 py-2 text-body transition-colors duration-150 ${
                    data.budgetPerPersonInr === b
                      ? "bg-forest text-paper"
                      : "border border-line text-muted-strong hover:border-accent"
                  }`}
                >
                  ₹{b.toLocaleString("en-IN")}
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-[var(--spacing-card)]">
            <h2 className="label-eyebrow">Already booked</h2>
            {list.length === 0 ? (
              <p className="mt-3 text-body text-muted-strong">
                Nothing booked. Anything you add here is treated as fixed — the plan works
                around it.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {list.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body text-ink">{b.name}</span>
                      <span className="block text-small text-muted-strong">
                        {b.date} at {b.startTime}
                      </span>
                    </span>
                    <Pill tone="warn">Can&rsquo;t move</Pill>
                    <button
                      onClick={() => setList((l) => l.filter((x) => x.id !== b.id))}
                      className="text-small text-muted-strong hover:text-ink"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <Button
              variant="secondary"
              className="mt-4"
              onClick={() =>
                setList((l) => [
                  ...l,
                  {
                    id: `booking-${Date.now().toString(36)}`,
                    name: "Lunch reservation",
                    date: days[Math.min(1, days.length - 1)] ?? data.arrivalDate,
                    startTime: "13:00",
                    durationMin: 90,
                    participants: trip.participants.map((p) => p.name),
                  },
                ])
              }
            >
              Add a booking
            </Button>
          </Card>
        </div>
      </ScreenShell>

      <StickyActionBar
        summary={
          <p className="text-small text-muted-strong">
            {days.length} {days.length === 1 ? "day" : "days"} · ₹
            {data.budgetPerPersonInr.toLocaleString("en-IN")} each ·{" "}
            {TRANSPORT.find((t) => t.id === data.transport)?.label}
          </p>
        }
      >
        <Button fullWidth disabled={!valid} onClick={() => onGenerate(data, list)}>
          Build the plan
        </Button>
      </StickyActionBar>
    </>
  );
}
