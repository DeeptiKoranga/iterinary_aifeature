import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Avatar } from "../primitives";
import type { Participant } from "../../types/domain";

interface AppHeaderProps {
  /** Who you are acting as. */
  identity: string;
  /** Everyone you could be, on the trip you are looking at. Empty on the
   *  dashboard, where there is no trip to pick a person from. */
  people: Participant[];
  onChangeIdentity: (name: string) => void;
  onHome: () => void;
  /** Steps back one phase. Absent when there is nowhere to go back to. */
  onBack?: (() => void) | undefined;
  /** What going back returns to, for the label. */
  backLabel?: string | undefined;
}

/**
 * Identity, not authentication.
 *
 * JOVI has no login. You say which of the trip's people you are, and the app
 * shows that person's view — their day, their preferences, their lock. The
 * picker lists the trip's real participants, so everyone the chat brought in
 * can be selected, not just a fixed pair.
 */
export function AppHeader({ identity, people, onChangeIdentity, onHome, onBack, backLabel }: AppHeaderProps) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const me = people.find((p) => p.name === identity);
  const label = me?.role === "host" ? "Host" : people.length > 0 ? "Travelling" : "You";
  const canPick = people.length > 1;

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={onHome}
            aria-label="JOVI — back to your trips"
            className="travel-wordmark"
          >
            <span className="travel-wordmark-mark"><ArrowUpRight aria-hidden="true" className="size-5" /></span>jovi<span className="travel-wordmark-dot">.</span>
          </button>

          {onBack && (
            <button
              onClick={onBack}
              aria-label={backLabel ? `Back to ${backLabel}` : "Back"}
              className="flex items-center gap-1.5 rounded-full border border-line bg-paper py-1.5 pl-2.5 pr-3.5 text-small text-muted-strong transition-colors duration-200 hover:border-accent hover:text-ink"
            >
              <span aria-hidden="true">←</span>
              <span className="hidden sm:inline">{backLabel ?? "Back"}</span>
            </button>
          )}
        </div>

        {!onBack && <p className="header-motto">Good plans. Great company.</p>}
        <div ref={wrap} className="relative">
          <button
            onClick={() => canPick && setOpen((v) => !v)}
            aria-haspopup={canPick ? "listbox" : undefined}
            aria-expanded={canPick ? open : undefined}
            title={canPick ? "Switch who you are" : undefined}
            className={`flex items-center gap-2.5 rounded-full border border-line bg-paper py-1.5 pl-1.5 pr-4 transition-colors duration-200 ${
              canPick ? "hover:border-accent" : "cursor-default"
            }`}
          >
            <Avatar name={identity} size="md" />
            <span className="text-left leading-tight">
              <span className="block text-small font-medium text-ink">{identity}</span>
              <span className="block text-micro text-muted-strong">{label}</span>
            </span>
          </button>

          {open && canPick && (
            <ul
              role="listbox"
              aria-label="Who are you?"
              className="absolute right-0 top-full mt-2 w-60 overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper py-1 shadow-[var(--shadow-lift)]"
            >
              <li className="px-4 pb-1 pt-2">
                <span className="label-eyebrow">Who are you?</span>
              </li>
              {people.map((p) => {
                const selected = p.name === identity;
                // The option IS the button. Putting role="option" on the
                // wrapper with the click handler on a child means assistive
                // tech announces something that cannot be activated.
                return (
                  <li key={p.id}>
                    <button
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onChangeIdentity(p.name);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 ${
                        selected ? "bg-sage/50" : "hover:bg-sage/30"
                      }`}
                    >
                      <Avatar name={p.name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-small text-ink">{p.name}</span>
                        {p.role === "host" && (
                          <span className="block text-micro text-muted-strong">Started this trip</span>
                        )}
                      </span>
                      {selected && <span aria-hidden="true" className="text-accent">✓</span>}
                    </button>
                  </li>
                );
              })}
              <li className="border-t border-line px-4 py-2">
                <p className="text-micro text-muted-strong">
                  No passwords — just say who you are.
                </p>
              </li>
            </ul>
          )}
        </div>
      </div>
    </header>
  );
}
