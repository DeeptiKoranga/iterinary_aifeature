import type { ReactNode } from "react";

interface StickyActionBarProps {
  /** Context shown beside the action on wide screens; hidden when space is tight. */
  summary?: ReactNode;
  children: ReactNode;
}

export function StickyActionBar({ summary, children }: StickyActionBarProps) {
  return (
    <div className="journey-action-wrap fixed inset-x-0 bottom-0 z-30 px-3 pb-3 sm:px-6 sm:pb-5">
      <div className="journey-action-bar mx-auto flex max-w-7xl items-center gap-4 rounded-[24px] border border-line bg-[color-mix(in_srgb,var(--color-paper)_96%,transparent)] px-5 py-4 shadow-[var(--shadow-lift)] backdrop-blur-xl sm:px-7">
        {summary && <div className="hidden flex-1 sm:block">{summary}</div>}
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">{children}</div>
      </div>
    </div>
  );
}
