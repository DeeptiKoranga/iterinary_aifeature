import { useRef, useState } from "react";
import { Button, Card, Pill } from "../../components/primitives";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import { readChatFile } from "./readChatFile";
import type { ParsedChat } from "../../whatsapp/parser";
import type { Trip } from "../../types/domain";

interface ImportProps {
  trip: Trip;
  existing?: { fileName: string; chat: ParsedChat } | undefined;
  onImported: (fileName: string, chat: ParsedChat) => void;
  onContinue: () => void;
}

export function Import({ trip, existing, onImported, onContinue }: ImportProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);

    const result = await readChatFile(file);
    setBusy(false);

    if (!result.ok) {
      setError(result.reason);
      return;
    }
    onImported(result.fileName, result.chat);
  }

  return (
    <>
      <ScreenShell hasStickyBar>
        <JourneyProgress current="gather" />

        <h1 className="mt-10 text-h1 font-bold tracking-[-0.022em]">Bring the chat in</h1>
        <p className="mt-2 max-w-[56ch] text-body text-muted-strong">
          Export your {trip.name} group from WhatsApp and choose the file. JOVI reads it to
          work out what everyone wants.
        </p>

        <Card className="mt-8 p-[var(--spacing-card)]">
          {existing ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-h3 font-semibold">{existing.fileName}</p>
                  <p className="mt-1 text-small text-muted-strong">
                    {existing.chat.messages.length} messages ·{" "}
                    {existing.chat.participants.length} people
                  </p>
                </div>
                <Pill tone="live" live>
                  Ready
                </Pill>
              </div>

              <ul className="mt-5 flex flex-wrap gap-2">
                {existing.chat.participants.map((name) => (
                  <li
                    key={name}
                    className="rounded-full bg-sage px-3 py-1 text-micro font-semibold text-forest"
                  >
                    {name}
                  </li>
                ))}
              </ul>

              {existing.chat.systemLineCount > 0 && (
                <p className="mt-4 text-small text-muted-strong">
                  {existing.chat.systemLineCount} system{" "}
                  {existing.chat.systemLineCount === 1 ? "line" : "lines"} skipped, such as
                  joins and the encryption notice.
                </p>
              )}

              <Button
                variant="ghost"
                className="mt-5"
                onClick={() => inputRef.current?.click()}
              >
                Choose a different file
              </Button>
            </>
          ) : (
            <div className="py-6 text-center">
              <p className="text-h3 font-semibold">No chat yet</p>
              <p className="mx-auto mt-2 max-w-[44ch] text-small text-muted-strong">
                In WhatsApp, open the group, then Export chat, then Without media. Pick the
                .txt file it produces.
              </p>
              <Button className="mt-6" onClick={() => inputRef.current?.click()} disabled={busy}>
                {busy ? "Reading…" : "Choose chat file"}
              </Button>
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            accept=".txt,text/plain"
            className="sr-only"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {error && (
            <p role="alert" className="mt-5 text-small text-warn">
              {error}
            </p>
          )}
        </Card>

        <p className="mt-6 max-w-[56ch] text-small text-muted-strong">
          The file is read in your browser and never uploaded. Only the messages are used,
          and only to work out preferences for this trip.
        </p>
      </ScreenShell>

      <StickyActionBar
        summary={
          existing ? (
            <p className="text-small text-muted-strong">
              {existing.chat.messages.length} messages from {existing.chat.participants.length}{" "}
              people, ready to read
            </p>
          ) : undefined
        }
      >
        <Button fullWidth disabled={!existing} onClick={onContinue}>
          Find everyone's preferences
        </Button>
      </StickyActionBar>
    </>
  );
}
