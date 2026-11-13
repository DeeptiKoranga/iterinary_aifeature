import { Compass } from "lucide-react";
import { useState } from "react";
import { Button, Input, Modal } from "../../components/primitives";
import { searchGazetteer } from "../../places/gazetteer";
import { resolveDestination } from "../../places/discover";
import type { Trip } from "../../types/domain";

interface CreateTripProps {
  open: boolean;
  onClose: () => void;
  onCreate: (trip: Trip) => void;
  /** Prefills the name field when this browser already knows who you are. */
  hostName?: string | undefined;
}

const WHATSAPP_PATTERN = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+/;

export function CreateTrip({ open, onClose, onCreate, hostName }: CreateTripProps) {
  const [host, setHost] = useState(hostName && hostName !== "there" ? hostName : "");
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const suggestions = searchGazetteer(destination, 4);
  const showSuggestions =
    destination.trim().length > 0 &&
    !suggestions.some((s) => s.name.toLowerCase() === destination.trim().toLowerCase());

  function reset() {
    setName("");
    setDestination("");
    setLink("");
    setError(null);
  }

  function close() {
    reset();
    onClose();
  }

  async function submit() {
    if (!host.trim()) {
      setError("Tell us your name so the group knows who started this.");
      return;
    }
    if (!name.trim() || !destination.trim()) {
      setError("Add a trip name and destination to continue.");
      return;
    }
    if (link.trim() && !WHATSAPP_PATTERN.test(link.trim())) {
      setError("That doesn't look like a WhatsApp group link.");
      return;
    }

    setBusy(true);
    const { destination: resolved, imageUrl } = await resolveDestination(destination);
    const now = Date.now();

    onCreate({
      id: `trip-${now.toString(36)}`,
      name: name.trim(),
      destination: resolved,
      dateLabel: "Dates to be set",
      phase: "invite",
      participants: [{ id: "p-host", name: host.trim(), role: "host" }],
      imageUrl,
      ...(link.trim() ? { whatsappLink: link.trim() } : {}),
      createdAt: now,
      updatedAt: now,
    });

    setBusy(false);
    reset();
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Plan a new trip"
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={busy}>
            {busy ? "Finding it…" : "Create trip"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="create-trip-intro"><span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-lime text-ink"><Compass aria-hidden="true" className="size-5" /></span><p>A name, a place, your favourite people.<br /><span className="text-muted-strong">That is how the good trips begin.</span></p></div>
        <Input
          label="Your name"
          value={host}
          placeholder="The name your group knows you by"
          hint="There's no login — this is just so everyone knows who's who."
          onChange={(e) => {
            setHost(e.target.value);
            setError(null);
          }}
        />

        <Input
          label="Trip name"
          value={name}
          placeholder="Mussoorie Getaway"
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />

        <div className="flex flex-col gap-2">
          <Input
            label="Destination"
            value={destination}
            placeholder="Anywhere — try Goa"
            autoComplete="off"
            onChange={(e) => {
              setDestination(e.target.value);
              setError(null);
            }}
          />
          {showSuggestions && suggestions.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <li key={s.name}>
                  <button
                    type="button"
                    onClick={() => setDestination(s.name)}
                    className="rounded-full border border-line bg-paper px-3 py-1.5 text-small text-ink transition-colors duration-150 hover:border-accent"
                  >
                    {s.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Input
          label="WhatsApp group link"
          hint="Optional. You can add this later."
          value={link}
          placeholder="https://chat.whatsapp.com/…"
          onChange={(e) => {
            setLink(e.target.value);
            setError(null);
          }}
        />

        {error && (
          <p role="alert" className="text-small text-warn">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
