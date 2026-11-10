"use client";

import { useEffect, useRef } from "react";

/**
 * One component for both patterns the spec asks for (§15): a side drawer on
 * desktop, a bottom sheet on mobile. Keeping them as one component is what
 * makes "open details without losing context" consistent everywhere.
 *
 * Accessibility: Escape closes, focus moves in on open and returns on close,
 * the backdrop is click-to-dismiss, and the page behind cannot scroll.
 */
export default function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restoreTo.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    // Defer so the panel exists before focus moves.
    const id = window.setTimeout(() => panelRef.current?.focus(), 0);

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(id);
      restoreTo.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex sm:justify-end" role="presentation">
      <div
        className="absolute inset-0 bg-black/25 motion-safe:animate-[fade_140ms_ease-out]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={[
          "relative flex w-full flex-col bg-[var(--color-surface)] outline-none",
          // Bottom sheet on mobile…
          "mt-auto max-h-[85vh] rounded-t-[18px]",
          "motion-safe:animate-[sheet_180ms_cubic-bezier(.22,1,.36,1)]",
          // …side drawer from the small breakpoint up.
          "sm:mt-0 sm:h-full sm:max-h-none sm:w-[min(440px,92vw)] sm:rounded-none sm:rounded-l-[18px]",
          "sm:motion-safe:animate-[slide_180ms_cubic-bezier(.22,1,.36,1)]",
        ].join(" ")}
      >
        {/* Grab handle reads as a sheet on touch; hidden on desktop. */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-[var(--color-line)]" />
        </div>

        <header className="flex items-start justify-between gap-4 px-5 pb-4 pt-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold leading-snug">{title}</h2>
            {subtitle && <p className="meta mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-muted)] hover:bg-[#f1f3f1]"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M3 3l10 10M13 3L3 13"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 pb-5">{children}</div>

        {footer && (
          <footer className="border-t border-[var(--color-line)] px-5 py-4">{footer}</footer>
        )}
      </div>
    </div>
  );
}
