"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const EXAMPLES = [
  {
    label: "Manali · differing interests",
    destination: "Manali",
    description:
      "4 of us going to Manali for 4 days in March, budget around 40000 total for everyone. we want to do stuff together but honestly everyone wants different things",
  },
  {
    label: "Goa · tight budget and time",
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
        setError(data?.error?.message ?? "Could not create the trip.");
        setBusy(false);
        return;
      }
      router.push(`/trips/${data.trip_id}`);
    } catch {
      setError("Could not reach the server.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:py-24">
      <p className="text-[13px] font-semibold tracking-wide uppercase text-[var(--color-teal)]">
        Roamly
      </p>
      <h1 className="mt-3 text-[32px] sm:text-[44px] font-bold leading-[1.1] tracking-tight">
        Plan a trip your whole group actually agrees on.
      </h1>
      <p className="mt-4 text-[16px] text-[var(--color-muted)] leading-relaxed max-w-xl">
        Tell us where you are going and what the trip is. Everyone adds what they want in
        their own words, and Roamly researches real activities, finds where the group
        disagrees, and builds a day-wise plan it can defend.
      </p>

      <div className="card mt-10">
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
        <p className="meta mt-2">
          The destination is fixed. Roamly plans what you do there — it will not talk you
          into somewhere else.
        </p>

        <label className="label mt-6" htmlFor="desc">
          Describe the trip in your own words
        </label>
        <textarea
          id="desc"
          className="field min-h-[120px] resize-y"
          placeholder="4 of us, 4 days in March, about 40000 total…"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <p className="meta mt-2">
          Messy is fine. Anything you leave out, Roamly will ask about rather than invent.
        </p>

        {error && (
          <div className="mt-5 rounded-[10px] border border-[#edcfcf] bg-[#fdf1f1] px-4 py-3 text-[14px] text-[var(--color-err)]">
            {error}
          </div>
        )}

        <button
          className="btn btn-primary mt-6 w-full sm:w-auto"
          onClick={create}
          disabled={busy || !destination.trim() || !description.trim()}
        >
          {busy ? "Reading your trip…" : "Start planning"}
        </button>
      </div>

      <div className="mt-8">
        <p className="meta mb-3">Or try one of the capstone scenarios:</p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              className="chip hover:bg-white"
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
    </main>
  );
}
