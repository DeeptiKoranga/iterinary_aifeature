"use client";

import { useEffect } from "react";

/** Skeletons stand in for content while a real operation runs (§10). */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`motion-safe:animate-pulse rounded-[8px] bg-[#eceeeb] ${className}`}
      aria-hidden="true"
    />
  );
}

export function ActivityCardSkeleton() {
  return (
    <div className="card" aria-hidden="true">
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="mt-3 h-3 w-full" />
      <Skeleton className="mt-1.5 h-3 w-4/5" />
      <div className="mt-4 flex gap-1.5">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card text-center">
      <p className="text-[15px] font-semibold">{title}</p>
      <p className="meta mx-auto mt-1.5 max-w-[42ch] leading-relaxed">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-[10px] border border-[#edcfcf] bg-[#fdf1f1] px-4 py-3 text-[14px] text-[var(--color-err)]"
    >
      <p>{message}</p>
      {onRetry && (
        <button className="btn btn-quiet mt-3" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

/**
 * Progress for a multi-stage operation (§12). It reports which stage is
 * actually running -- the spec forbids inventing completion percentages.
 */
export function StageProgress({ stages, current }: { stages: string[]; current: number }) {
  return (
    <ol className="space-y-2" aria-live="polite">
      {stages.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li
            key={s}
            className={`flex items-center gap-2.5 text-[13.5px] ${
              active ? "text-[var(--color-ink)]" : done ? "text-[var(--color-muted)]" : "text-[#aab2ae]"
            }`}
          >
            <span className="flex h-4 w-4 shrink-0 items-center justify-center">
              {done ? (
                <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M3 8.5l3.5 3.5L13 5"
                    fill="none"
                    stroke="var(--color-ok)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : active ? (
                <span className="h-2 w-2 rounded-full bg-[var(--color-teal)] motion-safe:animate-pulse" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-[#d6dad7]" />
              )}
            </span>
            {s}
          </li>
        );
      })}
    </ol>
  );
}

/** Transient confirmation after an action (§20). Auto-dismisses. */
export function Toast({
  message,
  tone = "ok",
  onDone,
}: {
  message: string;
  tone?: "ok" | "err";
  onDone: () => void;
}) {
  useEffect(() => {
    const id = window.setTimeout(onDone, 3200);
    return () => window.clearTimeout(id);
  }, [onDone]);

  return (
    <div
      role="status"
      className={`fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-[10px] px-4 py-2.5 text-[13.5px] text-white shadow-lg motion-safe:animate-[fade_160ms_ease-out] ${
        tone === "ok" ? "bg-[var(--color-ink)]" : "bg-[var(--color-err)]"
      }`}
    >
      {message}
    </div>
  );
}
