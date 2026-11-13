import { useMemo, useState } from "react";
import { Button, Card, Pill, Tabs, Avatar, EmptyState } from "../../components/primitives";
import { Lock, Star, Users, Split, Wallet, CheckCircle2, MessageSquareOff } from "lucide-react";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import { PreferenceCard } from "./PreferenceCard";
import { AddPreference } from "./AddPreference";
import { DestinationSlideshow } from "../../components/domain/DestinationSlideshow";
import "./preferences.css";
import {
  hardConstraints,
  itemKey,
  itemsFor,
  mustDos,
  sharedInterests,
  differences,
  groupBudgetInr,
  withoutRemovedItems,
} from "../../state/groupProfile";
import type { ExtractionRow } from "../../data/db";
import type { PreferenceItem } from "../../types/extraction";
import type { Trip } from "../../types/domain";

type View = "mine" | "group";

interface PreferencesProps {
  trip: Trip;
  row: ExtractionRow;
  currentUser: string;
  onRemove: (key: string) => void;
  onAdd: (participant: string, item: PreferenceItem) => void;
  onToggleLock: (participant: string) => void;
  onContinue: () => void;
}

export function Preferences({
  trip,
  row,
  currentUser,
  onRemove,
  onAdd,
  onToggleLock,
  onContinue,
}: PreferencesProps) {
  const [view, setView] = useState<View>("mine");
  const locked = row.lockedBy.includes(currentUser);
  const removed = useMemo(() => new Set(row.removed), [row.removed]);

  const mine = itemsFor(row.result, currentUser).filter(
    (i) => !removed.has(itemKey(currentUser, i)),
  );

  const visible = useMemo(() => withoutRemovedItems(row.result, row.removed), [row.result, row.removed]);

  const hard = hardConstraints(visible);
  const musts = mustDos(visible);
  const shared = sharedInterests(visible);
  const diffs = differences(visible);
  const budget = groupBudgetInr(visible);
  const confirmed = row.lockedBy.length;
  const profiles = [...new Set([...trip.participants.map((person) => person.name), ...visible.profiles.map((profile) => profile.participant)])]
    .map((participant) => ({ participant, items: itemsFor(visible, participant) }));

  return (
    <>
      <ScreenShell hasStickyBar>
        <JourneyProgress current="understand" />

        {row.fromFallback && (
          <Card className="mt-10 border-warn/35 bg-warn-soft/45 p-[var(--spacing-card-tight)]">
            <p className="text-body text-ink">
              The model couldn&rsquo;t be reached, so this is a saved example of the sample
              chat — not a fresh reading of your file.
            </p>
            <p className="mt-1 text-small text-muted-strong">
              Free-tier capacity comes and goes. Reload to try again.
            </p>
          </Card>
        )}

        <div className="preferences-layout">
        <aside className="preferences-destination" aria-label="Your destination">
          <DestinationSlideshow trip={trip} placeNames={row.result.mentionedPlaces} />
          <div className="preferences-trip-note">
            <p className="label-eyebrow">One trip. Your people.</p>
            <p className="mt-2 font-[family-name:var(--font-editorial)] text-h2">A little more like <em>all of you.</em></p>
            <p className="mt-3 text-small text-muted-strong">{trip.dateLabel} · {trip.participants.length} travellers</p>
            <div className="mt-4 flex items-center gap-2">
              {trip.participants.map((person) => <Avatar key={person.id} name={person.name} size="sm" />)}
            </div>
          </div>
        </aside>
        <div className="preferences-review">
        <p className="label-eyebrow text-accent">The group, understood</p>
        <h1 className="mt-3 text-h1 font-bold tracking-[-0.04em]">What everyone <span className="font-[family-name:var(--font-editorial)] font-normal italic">wants.</span></h1>
        <p className="mt-2 max-w-[56ch] text-body text-muted-strong">
          Read from your {trip.name} chat. Check yours is right, then lock it so the group can
          move on.
        </p>

        <div className="mt-7">
          <Tabs
            label="Preference view"
            active={view}
            onChange={setView}
            items={[
              { id: "mine", label: "Yours" },
              { id: "group", label: "Everyone" },
            ]}
          />
        </div>

        {view === "mine" ? (
          <section className="mt-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="label-eyebrow">{currentUser}&rsquo;s preferences</h2>
              {locked && <Pill tone="neutral">Locked</Pill>}
            </div>

            {mine.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={MessageSquareOff}
                  title="Nothing found for you"
                  detail="You may not have said much in the chat. Add what matters to you below."
                />
              </div>
            ) : (
              <ul className="mt-4 flex flex-col gap-3">
                {mine.map((item) => (
                  <PreferenceCard
                    key={itemKey(currentUser, item)}
                    item={item}
                    quote={item.evidence.quote}
                    onRemove={locked ? undefined : () => onRemove(itemKey(currentUser, item))}
                  />
                ))}
              </ul>
            )}

            {!locked && (
              <div className="mt-4">
                <AddPreference onAdd={(item) => onAdd(currentUser, item)} />
              </div>
            )}

            <div className="mt-7">
              <Button
                variant={locked ? "secondary" : "primary"}
                onClick={() => onToggleLock(currentUser)}
              >
                {locked ? "Unlock to make changes" : "Lock mine in"}
              </Button>
            </div>
          </section>
        ) : (
          <section className="mt-6 flex flex-col gap-5">
            <section aria-label="Travel profiles" className="flex flex-col gap-4">
              <h2 className="label-eyebrow">Your travel people</h2>
              {profiles.map((profile) => (
                <Card key={profile.participant} className="p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <Avatar name={profile.participant} />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-h3 font-semibold">{profile.participant}</h3>
                      <p className="text-small text-muted-strong">{profile.items.length} {profile.items.length === 1 ? "preference" : "preferences"} from the chat</p>
                    </div>
                    <Pill tone={row.lockedBy.includes(profile.participant) ? "live" : "neutral"}>
                      {row.lockedBy.includes(profile.participant) ? "Locked in" : "To review"}
                    </Pill>
                  </div>
                  {profile.items.length ? (
                    <ul className="mt-4 flex flex-col gap-3">
                      {profile.items.map((item) => <PreferenceCard key={itemKey(profile.participant, item)} item={item} quote={item.evidence.quote} />)}
                    </ul>
                  ) : <p className="mt-4 text-small text-muted-strong">No preferences found in the chat yet.</p>}
                  {profile.participant === currentUser && <Button variant="ghost" className="mt-3" onClick={() => setView("mine")}>Review your preferences</Button>}
                </Card>
              ))}
            </section>
            <Card className="p-[var(--spacing-card)]">
              <h2 className="label-eyebrow inline-flex items-center gap-1.5">
                <Lock strokeWidth={2} className="size-3.5" />
                Must work around
              </h2>
              {hard.length === 0 ? (
                <p className="mt-3 text-body text-muted-strong">Nothing fixed so far.</p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2">
                  {hard.map((i) => (
                    <li
                      key={itemKey(i.participant, i)}
                      className="flex items-center gap-3 border-l-2 border-warn/60 pl-3"
                    >
                      <Avatar name={i.participant} size="sm" />
                      <span className="flex-1 text-body text-ink">{i.value}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {shared.length > 0 && (
              <Card className="p-[var(--spacing-card)]">
                <h2 className="label-eyebrow inline-flex items-center gap-1.5">
                  <Users strokeWidth={2} className="size-3.5" />
                  Everyone&rsquo;s keen on
                </h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {shared.map((s) => (
                    <li
                      key={s.value}
                      className="inline-flex items-center gap-2 rounded-full border border-line bg-ivory py-1.5 pl-3 pr-2"
                    >
                      <span className="text-small text-ink">{s.value}</span>
                      <span className="flex -space-x-1.5">
                        {s.participants.map((n) => (
                          <Avatar key={n} name={n} size="sm" ringed />
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {musts.length > 0 && (
              <Card className="p-[var(--spacing-card)]">
                <h2 className="label-eyebrow inline-flex items-center gap-1.5">
                  <Star strokeWidth={2} className="size-3.5" />
                  Personal must-dos
                </h2>
                <ul className="mt-3 flex flex-col gap-2">
                  {musts.map((i) => (
                    <li key={itemKey(i.participant, i)} className="flex items-center gap-3">
                      <Avatar name={i.participant} size="sm" />
                      <span className="text-body text-ink">{i.value}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {diffs.length > 0 && (
              <Card className="p-[var(--spacing-card)]">
                <h2 className="label-eyebrow inline-flex items-center gap-1.5">
                  <Split strokeWidth={2} className="size-3.5" />
                  Worth planning around
                </h2>
                <ul className="mt-3 flex flex-col gap-3">
                  {diffs.map((d) => (
                    <li key={d.topic}>
                      <p className="text-body text-ink">{d.topic}</p>
                      <p className="mt-0.5 text-small text-muted-strong">
                        {d.blockedBy} is out; {d.wantedBy.join(" and ")} still keen. You can
                        split up for this one.
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <Card className="p-[var(--spacing-card)]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="label-eyebrow inline-flex items-center gap-1.5">
                    <Wallet strokeWidth={2} className="size-3.5" />
                    Budget
                  </h2>
                  <p className="mt-1 text-h3 font-semibold">
                    {budget === null ? "Not agreed yet" : `₹${budget.toLocaleString("en-IN")} each`}
                  </p>
                </div>
                <div className="text-right">
                  <h2 className="label-eyebrow inline-flex items-center gap-1.5">
                    <CheckCircle2 strokeWidth={2} className="size-3.5" />
                    Locked in
                  </h2>
                  <p className="mt-1 text-h3 font-semibold">
                    {confirmed} of {trip.participants.length}
                  </p>
                </div>
              </div>
            </Card>
          </section>
        )}
        </div>
        </div>
      </ScreenShell>

      <StickyActionBar
        summary={
          <p className="text-small text-muted-strong">
            {hard.length} fixed {hard.length === 1 ? "thing" : "things"} to work around ·{" "}
            {confirmed} of {trip.participants.length} locked in
          </p>
        }
      >
        <Button fullWidth disabled={!locked} onClick={onContinue}>
          {locked ? "Find things to do" : "Lock yours in to continue"}
        </Button>
      </StickyActionBar>
    </>
  );
}
