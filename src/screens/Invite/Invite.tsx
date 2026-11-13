import { useState } from "react";
import { Button, Card, Input, Pill, Avatar, Toast, PlaceImage } from "../../components/primitives";
import { ArrowUpRight, MessageCircle, Users } from "lucide-react";
import "./Invite.css";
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

        <section className="invite-intro">
          <div className="invite-intro-copy">
            <p className="label-eyebrow">Good trips start with good company</p>
            <h1>Get your people.<br /><em>Go somewhere.</em></h1>
            <p className="mt-5 max-w-[39ch] text-body text-muted-strong">A shared adventure starts here. Bring everyone in, then let the ideas fly.</p>
            <div className="mt-7 inline-flex items-center gap-3 rounded-full border border-line bg-paper py-2 pl-2 pr-5">
              <span className="flex -space-x-2">{trip.participants.slice(0, 4).map((p) => <Avatar key={p.id} name={p.name} size="sm" ringed />)}</span>
              <span className="text-small">{trip.participants.length} {trip.participants.length === 1 ? "traveller" : "travellers"} on board</span>
            </div>
          </div>
          <Card shape="hero" className="invite-trip-cover relative p-0">
            <PlaceImage src={trip.imageUrl} alt={trip.destination.name} category="place" seed={trip.id} eager className="absolute inset-0 size-full" />
            <div className="absolute inset-0 bg-gradient-to-t from-[rgba(29,41,37,0.9)] via-transparent to-transparent" />
            <span className="invite-ticket"><ArrowUpRight className="size-4" /> The next adventure</span>
            <div className="absolute inset-x-0 bottom-0 p-7 text-paper">
              <p className="text-small opacity-90">{trip.destination.label ?? trip.destination.name} · {trip.dateLabel}</p>
              <h2 className="mt-2 text-[clamp(28px,4vw,42px)] leading-tight tracking-[-0.04em]">{trip.name}</h2>
            </div>
          </Card>
        </section>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Card className="invite-share p-[var(--spacing-card)]">
            <span className="invite-step" aria-hidden="true">01 <ArrowUpRight className="size-5" /></span>
            <h2 className="invite-section-title">Pass the invite around</h2>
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
            <span className="invite-step" aria-hidden="true">02 <Users className="size-5" /></span>
            <h2 className="invite-section-title">Who&rsquo;s coming</h2>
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

        <Card className="invite-whatsapp mt-5 p-[var(--spacing-card)]">
          <div>
          <h2 className="invite-section-title inline-flex items-center gap-2"><MessageCircle className="size-5" /> Your WhatsApp group</h2>
          <p className="mt-2 max-w-[60ch] text-small text-muted-strong">
            Talk about the trip where you already talk. JOVI doesn&rsquo;t read your group —
            later you&rsquo;ll export the chat and bring it in yourself.
          </p>
          </div>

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
