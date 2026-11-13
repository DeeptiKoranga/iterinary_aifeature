import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Modal({ open, onClose, title, children, footer }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  /** Held in a ref so the effects below never depend on it.
   *
   *  A caller almost always passes an inline arrow or a plain function, which
   *  is a new reference on every render. Putting that in a dependency array
   *  re-runs the effect on every keystroke — and since this effect moves
   *  focus, that made it impossible to type more than one character. */
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Escape to close. Bound once per open, never re-bound while typing.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Lock scrolling behind the dialog.
  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open]);

  /** Focus moves exactly once, when the dialog opens, and returns where it
   *  came from when it closes. Anything that re-runs this steals focus from
   *  whatever the user is typing into. */
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previouslyFocused?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div
        className="absolute inset-0 bg-[rgba(22,37,27,0.5)] backdrop-blur-[6px]"
        style={{ animation: "jovi-fade 200ms var(--ease-calm)" }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative z-10 max-h-[calc(100dvh-1.5rem)] w-full max-w-xl overflow-y-auto rounded-t-[var(--radius-hero)] border border-line bg-paper p-[var(--spacing-card)] shadow-[var(--shadow-lift)] sm:rounded-[var(--radius-hero)]"
        style={{ animation: "jovi-rise 260ms var(--ease-calm)" }}
      >
        <div className="flex items-start justify-between gap-4"><h2 className="text-h2 font-medium tracking-tight">{title}</h2><button type="button" onClick={onClose} aria-label="Close dialog" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-ivory text-muted-strong hover:bg-sage"><X aria-hidden="true" className="size-4" /></button></div>
        <div className="mt-5">{children}</div>
        {footer && <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-end">{footer}</div>}
      </div>

      <style>{`
        @keyframes jovi-fade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes jovi-rise {
          from { opacity: 0; transform: translateY(12px) scale(0.985) }
          to   { opacity: 1; transform: translateY(0) scale(1) }
        }
      `}</style>
    </div>
  );
}
