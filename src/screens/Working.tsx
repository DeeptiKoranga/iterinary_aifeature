import { Button } from "../components/primitives";
import { Sparkles, AlertCircle } from "lucide-react";
import { JourneyProgress, ScreenShell } from "../components/layout";
import { DestinationSlideshow } from "../components/domain/DestinationSlideshow";
import type { Trip, JourneyStage } from "../types/domain";

interface WorkingProps {
  trip: Trip;
  stage: JourneyStage;
  title: string;
  detail: string;
  error?: string | undefined;
  onRetry?: (() => void) | undefined;
}

/** Shown while an AI call is in flight, and when one fails. A failure states
 *  what went wrong rather than spinning forever — free-tier capacity makes
 *  this a normal path, not an exceptional one. */
export function Working({ trip, stage, title, detail, error, onRetry }: WorkingProps) {
  return (
    <ScreenShell>
      <JourneyProgress current={stage} />
      <div className="mx-auto mt-12 max-w-3xl text-center">
        <span className={`mx-auto mb-6 flex size-16 items-center justify-center rounded-full ${error ? "bg-warn-soft text-warn" : "bg-lime text-ink"}`}>
          {error ? <AlertCircle className="size-7" aria-hidden="true" /> : <Sparkles className="size-7 motion-safe:animate-pulse" aria-hidden="true" />}
        </span>
        {error ? (
          <>
            <h1 className="font-[family-name:var(--font-editorial)] text-h1">That didn&rsquo;t work</h1>
            <p role="alert" className="mx-auto mt-3 max-w-[56ch] text-body text-muted-strong">{error}</p>
            {onRetry && (
              <Button
                onClick={onRetry}
                className="mt-6"
              >
                Try again
              </Button>
            )}
          </>
        ) : (
          <>
            <p className="label-eyebrow text-accent">Your people. Your kind of trip.</p>
            <h1 className="mt-3 font-[family-name:var(--font-editorial)] text-h1">
              {title}
            </h1>
            <p role="status" className="mx-auto mt-3 max-w-[56ch] text-body text-muted-strong">{detail}</p>
          </>
        )}
      </div>
      <DestinationSlideshow trip={trip} />
    </ScreenShell>
  );
}
