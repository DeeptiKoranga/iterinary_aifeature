import type { ReactNode } from "react";

interface StickyActionBarProps {
  /** Context shown beside the action on wide screens; hidden when space is tight. */
  summary?: ReactNode;
  children: ReactNode;
}

export function StickyActionBar({ summary, children }: StickyActionBarProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[color-mix(in_srgb,var(--color-paper)_92%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-[var(--spacing-gutter)] py-4 sm:px-6">
        {summary && <div className="hidden flex-1 sm:block">{summary}</div>}
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">{children}</div>
      </div>
    </div>
  );
}
