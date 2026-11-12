import { useState } from "react";
import { Button, Card, Input, Pill, Avatar, Toast } from "../../components/primitives";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import { inviteLinkFor, prettyLink, isWhatsappGroupLink } from "./inviteLink";
import type { Trip } from "../../types/domain";

interface InviteProps {
  trip: Trip;
  onAddMember: (name: string) => void;
  onSetWhatsapp: (link: string) => void;
  onContinue: () => void;
}

export function Invite({ trip, onAddMember, onSetWhatsapp, onContinue }: InviteProps) {
  const [name, setName] = useState("");
  const [link, setLink] = useState(trip.whatsappLink ?? "");
  const [toast, setToast] = useState<string | null>(null);

  const url = inviteLinkFor(trip.id);
  const display = prettyLink(trip.name, trip.destination.name);
  const whatsappOk = isWhatsappGroupLink(link);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setToast("Link copied");
    } catch {
      // Clipboard access varies by browser and context, so fall back to
      // selecting the text rather than claiming a copy that did not happen.
      setToast("Couldn't copy — select the link and copy it");
    }
  }

  async function share() {
    if (!navigator.share) {
      void copy();
      return;
    }
    try {
      await navigator.share({ title: trip.name, text: `Join our ${trip.destination.name} trip`, url });
    } catch {
      // The user dismissed the share sheet. Nothing to report.
    }
  }

  function addMember() {
    const trimmed = name.trim();
    if (!trimmed) return;
    onAddMember(trimmed);
    setName("");
    setToast(`${trimmed} added`);
  }

  return (
    <>
      <ScreenShell hasStickyBar>
        <JourneyProgress current="gather" />

        <Card shape="hero" className="mt-8 p-0">
          <div className="relative aspect-[21/9] overflow-hidden">
            <img src={trip.imageUrl} alt={trip.destination.name} className="size-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[rgba(24,48,39,0.75)] to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
              <p className="text-small font-medium text-[rgba(255,253,250,0.85)]">
                {trip.destination.label ?? trip.destination.name} · {trip.dateLabel}
              </p>
              <h1 className="mt-1 text-h1 font-bold tracking-[-0.022em] text-paper">{trip.name}</h1>
            </div>
          </div>
        </Card>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Card className="p-[var(--spacing-card)]">
            <h2 className="label-eyebrow">Invite the group</h2>
            <p className="mt-2 text-small text-muted-strong">
              Send this to whoever is coming. Opening it joins them to the trip.
            </p>

            <div className="mt-4 flex items-center gap-2 rounded-[var(--radius-control)] border border-line bg-ivory px-3 py-2.5">
              <span className="min-w-0 flex-1 truncate text-small text-ink">{display}</span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => void copy()}>Copy link</Button>
              <Button variant="secondary" onClick={() => void share()}>
                Share
              </Button>
            </div>

            <p className="mt-4 text-small text-muted-strong">
              The link works in this browser, where the trip is stored. On someone else&rsquo;s
              phone it won&rsquo;t find anything — JOVI keeps everything on your device.
            </p>
          </Card>

          <Card className="p-[var(--spacing-card)]">
            <h2 className="label-eyebrow">Who&rsquo;s coming</h2>
            <ul className="mt-3 flex flex-col divide-y divide-line">
              {trip.participants.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <Avatar name={p.name} />
                  <span className="flex-1 text-body text-ink">{p.name}</span>
                  {p.role === "host" && <Pill tone="neutral">Host</Pill>}
                </li>
              ))}
            </ul>

            <div className="mt-4 flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Add someone"
                  value={name}
                  placeholder="Their name"
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addMember();
                  }}
                />
              </div>
              <Button variant="secondary" onClick={addMember} disabled={!name.trim()}>
                Add
              </Button>
            </div>

            <p className="mt-3 text-small text-muted-strong">
              Use the names they go by in WhatsApp — that&rsquo;s how JOVI matches people when
              you import the chat.
            </p>
          </Card>
        </div>

        <Card className="mt-5 p-[var(--spacing-card)]">
          <h2 className="label-eyebrow">Your WhatsApp group</h2>
          <p className="mt-2 max-w-[60ch] text-small text-muted-strong">
            Talk about the trip where you already talk. JOVI doesn&rsquo;t read your group —
            later you&rsquo;ll export the chat and bring it in yourself.
          </p>

          <div className="mt-4 max-w-md">
            <Input
              label="Group invite link"
              value={link}
              placeholder="https://chat.whatsapp.com/…"
              onChange={(e) => {
                setLink(e.target.value);
                onSetWhatsapp(e.target.value);
              }}
              {...(link.trim() && !whatsappOk
                ? { error: "That doesn't look like a WhatsApp group link." }
                : {})}
            />
          </div>
        </Card>
      </ScreenShell>

      <StickyActionBar
        summary={
          <p className="text-small text-muted-strong">
            {trip.participants.length}{" "}
            {trip.participants.length === 1 ? "person" : "people"} so far
          </p>
        }
      >
        <Button fullWidth disabled={!whatsappOk} onClick={onContinue}>
          {whatsappOk ? "Start talking it over" : "Add your group link to continue"}
        </Button>
      </StickyActionBar>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
