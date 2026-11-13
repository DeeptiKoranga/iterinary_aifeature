import { useRef, useState } from "react";
import { Upload, FileText, Check, AlertTriangle, Users, MessageSquare, ArrowUpRight } from "lucide-react";
import { Button, Card, Pill } from "../../components/primitives";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import { readChatFile } from "./readChatFile";
import type { ParsedChat } from "../../whatsapp/parser";
import type { Trip } from "../../types/domain";
import { DestinationSlideshow } from "../../components/domain/DestinationSlideshow";
import "./import.css";

interface ImportProps {
  trip: Trip;
  existing?: { fileName: string; chat: ParsedChat } | undefined;
  onImported: (fileName: string, chat: ParsedChat, hostAs?: string) => void;
  onContinue: () => void;
}

export function Import({ trip, existing, onImported, onContinue }: ImportProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  /** A parsed file waiting for the host to say which chat name is theirs. */
  const [pending, setPending] = useState<{ fileName: string; chat: ParsedChat } | null>(null);
  const hostName = trip.participants.find((p) => p.role === "host")?.name ?? "";

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setPending(null);

    const result = await readChatFile(file);
    setBusy(false);

    if (!result.ok) {
      setError(result.reason);
      return;
    }
    // WhatsApp exports contact names, which rarely match what the host typed.
    // Without asking, the host becomes a phantom member with no messages.
    const inChat = result.chat.participants.some((n) => n.toLowerCase() === hostName.toLowerCase());
    if (!inChat) {
      setPending({ fileName: result.fileName, chat: result.chat });
      return;
    }
    onImported(result.fileName, result.chat);
  }

  function confirmHost(hostAs?: string) {
    if (!pending) return;
    onImported(pending.fileName, pending.chat, hostAs);
    setPending(null);
  }

  /** Dragging fires on every child element, so the counter stops the zone
   *  flickering as the pointer crosses the text inside it. */
  const depth = useRef(0);

  return (
    <>
      <ScreenShell hasStickyBar>
        <JourneyProgress current="gather" />

        <div className="import-layout">
        <div className="min-w-0">
        <p className="label-eyebrow text-accent">From group chat to great trip</p>
        <h1 className="mt-3 text-h1 font-bold tracking-[-0.04em]">Bring the <span className="font-[family-name:var(--font-editorial)] font-normal italic">chat in.</span></h1>
        <p className="mt-2 max-w-[56ch] text-body text-muted-strong">
          Export your {trip.name} group from WhatsApp and drop the file here. JOVI reads it to
          work out what everyone wants.
        </p>

        {pending ? (
          <Card className="enter-rise mt-8 p-[var(--spacing-card)]">
            <h2 className="text-h3 font-semibold">Which one is you?</h2>
            <p className="mt-1 text-small text-muted-strong">
              {pending.fileName} has no one called {hostName}. Pick your name as it appears in
              the chat, so your messages count as yours.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {pending.chat.participants.map((name) => (
                <li key={name}>
                  <Button variant="secondary" onClick={() => confirmHost(name)}>
                    {name}
                  </Button>
                </li>
              ))}
            </ul>
            <Button variant="ghost" className="mt-4" onClick={() => confirmHost()}>
              I&rsquo;m not in this chat
            </Button>
          </Card>
        ) : existing ? (
          <Card className="enter-rise mt-8 p-[var(--spacing-card)]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-sage">
                  <FileText strokeWidth={1.75} className="size-5 text-forest" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-h3 font-semibold">{existing.fileName}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-muted-strong">
                    <span className="inline-flex items-center gap-1.5">
                      <MessageSquare strokeWidth={1.75} className="size-3.5" />
                      {existing.chat.messages.length} messages
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users strokeWidth={1.75} className="size-3.5" />
                      {existing.chat.participants.length} people
                    </span>
                  </p>
                </div>
              </div>
              <Pill tone="live" live>
                Ready
              </Pill>
            </div>

            <ul className="mt-5 flex flex-wrap gap-2">
              {existing.chat.participants.map((name) => (
                <li
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-full bg-sage px-3 py-1.5 text-small font-medium text-forest"
                >
                  <Check strokeWidth={2.5} className="size-3.5" />
                  {name}
                </li>
              ))}
            </ul>

            {existing.chat.systemLineCount > 0 && (
              <p className="mt-4 text-small text-muted-strong">
                {existing.chat.systemLineCount} system{" "}
                {existing.chat.systemLineCount === 1 ? "line" : "lines"} skipped — joins, group
                renames, the encryption notice.
              </p>
            )}

            <Button variant="ghost" className="mt-5" onClick={() => inputRef.current?.click()}>
              Choose a different file
            </Button>
          </Card>
        ) : (
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              depth.current += 1;
              setDragging(true);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={() => {
              depth.current -= 1;
              if (depth.current <= 0) setDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              depth.current = 0;
              setDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`mt-8 flex flex-col items-center rounded-[var(--radius-card)] border-2 border-dashed px-6 py-14 text-center transition-colors duration-[var(--motion-hover)] ${
              dragging ? "border-accent bg-sage/40" : "border-accent/35 bg-paper"
            }`}
          >
            <span
              className={`flex size-14 items-center justify-center rounded-full transition-transform duration-[var(--motion-hover)] ${
                dragging ? "scale-110 bg-accent text-paper" : "bg-sage text-forest"
              }`}
            >
              <Upload strokeWidth={1.75} className="size-6" />
            </span>

            <p className="mt-5 text-h3 font-semibold">
              {busy ? "Reading your chat…" : dragging ? "Drop it here" : "Drop the chat file here"}
            </p>

            {busy ? (
              <div className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-line">
                <div className="h-full w-1/3 rounded-full bg-accent shimmer" />
              </div>
            ) : (
              <>
                <p className="mx-auto mt-2 max-w-[44ch] text-small text-muted-strong">
                  In WhatsApp: open the group, Export chat, then Without media. Pick the .txt
                  file it produces.
                </p>
                <Button className="mt-6" onClick={() => inputRef.current?.click()}>
                  Choose a file
                </Button>
              </>
            )}
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          aria-label="Upload WhatsApp chat"
          accept=".txt,text/plain"
          className="sr-only"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        {error && (
          <p
            role="alert"
            className="mt-5 inline-flex items-start gap-2 text-small text-warn"
          >
            <AlertTriangle strokeWidth={1.75} className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}

        <p className="mt-6 max-w-[56ch] text-small text-muted-strong">
          The file is read in your browser and never uploaded. Only the messages are used, and
          only to work out preferences for this trip.
        </p>
        </div>
        <aside className="import-guide" aria-label="Getting your chat ready">
          <div className="flex items-center justify-between gap-4">
            <p className="label-eyebrow">A few messages. A shared adventure.</p>
            <ArrowUpRight className="size-5 shrink-0" aria-hidden="true" />
          </div>
          <DestinationSlideshow trip={trip} />
          <h2 className="mt-7 text-h3 font-semibold">Your WhatsApp export, in three taps</h2>
          <ol className="import-steps mt-5">
            <li><span>01</span><p>Open your travel group in WhatsApp.</p></li>
            <li><span>02</span><p>Choose <strong>Export chat</strong> in the group options.</p></li>
            <li><span>03</span><p>Select <strong>Without media</strong> and save the .txt file.</p></li>
          </ol>
        </aside>
        </div>
      </ScreenShell>

      <StickyActionBar
        summary={
          existing ? (
            <p className="text-small text-muted-strong">
              {existing.chat.messages.length} messages from{" "}
              {existing.chat.participants.length} people, ready to read
            </p>
          ) : undefined
        }
      >
        <Button fullWidth disabled={!existing} onClick={onContinue}>
          Find everyone&rsquo;s preferences
        </Button>
      </StickyActionBar>
    </>
  );
}
