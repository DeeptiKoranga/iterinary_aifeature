import { useLayoutEffect, type ReactNode } from "react";

interface ScreenShellProps {
  children: ReactNode;
  /** Extra bottom padding when a sticky action bar is present. */
  hasStickyBar?: boolean;
}

export function ScreenShell({ children, hasStickyBar = false }: ScreenShellProps) {
  // A trip opened from a scrolled dashboard should start below the header.
  useLayoutEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <main
      className={`travel-screen mx-auto w-full max-w-7xl px-[var(--spacing-gutter)] pt-6 sm:px-8 sm:pt-9 ${
        hasStickyBar ? "pb-32" : "pb-28"
      }`}
    >
      {children}
    </main>
  );
}
