import { Card } from "../components/primitives";
import { JourneyProgress, ScreenShell } from "../components/layout";
import type { JourneyStage } from "../types/domain";

interface WorkingProps {
  stage: JourneyStage;
  title: string;
  detail: string;
  error?: string | undefined;
  onRetry?: (() => void) | undefined;
}

/** Shown while an AI call is in flight, and when one fails. A failure states
 *  what went wrong rather than spinning forever — free-tier capacity makes
 *  this a normal path, not an exceptional one. */
export function Working({ stage, title, detail, error, onRetry }: WorkingProps) {
  return (
    <ScreenShell>
      <JourneyProgress current={stage} />
      <Card className="mt-12 p-[var(--spacing-card)]">
        {error ? (
          <>
            <h1 className="text-h2 font-semibold">That didn&rsquo;t work</h1>
            <p className="mt-2 max-w-[56ch] text-body text-muted-strong">{error}</p>
            {onRetry && (
              <button
                onClick={onRetry}
                className="mt-5 rounded-[var(--radius-control)] bg-forest px-5 py-2.5 text-body text-paper"
              >
                Try again
              </button>
            )}
          </>
        ) : (
          <>
            <h1 className="flex items-center gap-3 text-h2 font-semibold">
              <span className="pulse-live text-accent" aria-hidden="true" />
              {title}
            </h1>
            <p className="mt-2 max-w-[56ch] text-body text-muted-strong">{detail}</p>
          </>
        )}
      </Card>
    </ScreenShell>
  );
}
