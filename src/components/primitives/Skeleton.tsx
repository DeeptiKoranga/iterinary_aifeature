interface SkeletonProps {
  className?: string;
  /** Staggers a list so rows appear to settle rather than flash in. */
  delayMs?: number;
}

/** A shape standing in for content that is coming. Shows the layout rather
 *  than a spinner, so the page does not jump when it arrives. */
export function Skeleton({ className = "", delayMs = 0 }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`shimmer rounded-[10px] ${className}`}
      style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
    />
  );
}

/** The recommendation card's shape, used while places are being found. */
export function CardSkeleton({ delayMs = 0 }: { delayMs?: number }) {
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper">
      <Skeleton className="h-40 w-full rounded-none" delayMs={delayMs} />
      <div className="flex flex-col gap-2.5 p-[var(--spacing-card-tight)]">
        <Skeleton className="h-5 w-2/3" delayMs={delayMs + 60} />
        <Skeleton className="h-3.5 w-full" delayMs={delayMs + 120} />
        <Skeleton className="h-3.5 w-4/5" delayMs={delayMs + 180} />
      </div>
    </div>
  );
}
