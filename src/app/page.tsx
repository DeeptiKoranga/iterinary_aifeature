"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ErrorState } from "@/components/ui/States";

const EXAMPLES = [
  {
    label: "Manali, four people who want different things",
    destination: "Manali",
    description:
      "4 of us going to manali for 4 days in march, budget around 40000 total for everyone. we wanna do stuff together but honestly everyone wants diff things lol",
  },
  {
    label: "Goa, tight on money and time",
    destination: "Goa",
    description:
      "five friends, four days in goa, 60k budget all in. want beaches water sports and good local food without wasting the whole day travelling between places",
  },
];

export default function Start() {
  const router = useRouter();
  const [destination, setDestination] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination, description }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "The trip could not be created.");
        setBusy(false);
        return;
      }
      router.push(`/trips/${data.trip_id}`);
    } catch {
      setError("The server could not be reached.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-[62rem] px-5 pb-24 pt-14 sm:pt-24">
      <div className="grid gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div className="lg:pt-6">
          <h1 className="max-w-[16ch] text-[34px] font-bold leading-[1.06] tracking-[-0.025em] sm:text-[46px]">
            Where are we going?
          </h1>
          <p className="mt-5 max-w-[46ch] text-[16.5px] leading-[1.6] text-[var(--color-muted)]">
            Four friends, four different ideas of a good trip. Tell Roamly the destination and
            what everyone wants, and it will research real activities, find where you disagree,
            and build a plan it can defend.
          </p>

          {/* The honesty promise is the product, so it leads rather than hides
              in a footer. */}
          <dl className="mt-9 space-y-4 border-l border-[var(--color-line)] pl-5">
            <div>
              <dt className="text-[14.5px] font-semibold">It will not invent a price</dt>
              <dd className="mt-0.5 max-w-[44ch] text-[13.5px] leading-relaxed text-[var(--color-muted)]">
                Anything it could not confirm is marked unknown, never filled in with a
                plausible number.
              </dd>
            </div>
            <div>
              <dt className="text-[14.5px] font-semibold">Hard limits stay hard</dt>
              <dd className="mt-0.5 max-w-[44ch] text-[13.5px] leading-relaxed text-[var(--color-muted)]">
                If someone cannot do steep climbs, they are never scheduled into one.
              </dd>
            </div>
            <div>
              <dt className="text-[14.5px] font-semibold">You approve every change</dt>
              <dd className="mt-0.5 max-w-[44ch] text-[13.5px] leading-relaxed text-[var(--color-muted)]">
                Roamly proposes. Nothing is applied to your plan until you say so.
              </dd>
            </div>
          </dl>
        </div>

        <div className="card lg:sticky lg:top-10 lg:h-fit">
          <label className="label" htmlFor="dest">
            Where are you going?
          </label>
          <input
            id="dest"
            className="field"
            placeholder="Manali"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
          />
          <p className="meta mt-2 leading-relaxed">
            Roamly plans what you do there. It will not talk you into somewhere else.
          </p>

          <label className="label mt-6" htmlFor="desc">
            What is the trip?
          </label>
          <textarea
            id="desc"
            className="field min-h-[128px] resize-y"
            placeholder="4 of us, 4 days in March, about 40000 total…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <p className="meta mt-2 leading-relaxed">
            Write it how you would say it. Anything you leave out, Roamly asks about rather than
            invents.
          </p>

          {error && (
            <div className="mt-5">
              <ErrorState message={error} />
            </div>
          )}

          <button
            className="btn btn-primary mt-6 w-full"
            onClick={create}
            disabled={busy || !destination.trim() || !description.trim()}
          >
            {busy ? "Reading your trip…" : "Plan my trip"}
          </button>

          <div className="mt-7 border-t border-[var(--color-line)] pt-5">
            <p className="meta">Or start from one of these</p>
            <div className="mt-2.5 space-y-1.5">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  className="block w-full text-left text-[13.5px] leading-snug text-[var(--color-teal)] hover:underline"
                  onClick={() => {
                    setDestination(ex.destination);
                    setDescription(ex.description);
                  }}
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
