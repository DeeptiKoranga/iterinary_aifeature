import type { ReactNode } from "react";

interface ScreenShellProps {
  children: ReactNode;
  /** Extra bottom padding when a sticky action bar is present. */
  hasStickyBar?: boolean;
}

export function ScreenShell({ children, hasStickyBar = false }: ScreenShellProps) {
  return (
    <main
      className={`mx-auto w-full max-w-6xl px-[var(--spacing-gutter)] pt-8 sm:px-6 sm:pt-12 ${
        hasStickyBar ? "pb-32" : "pb-28"
      }`}
    >
      {children}
    </main>
  );
}
