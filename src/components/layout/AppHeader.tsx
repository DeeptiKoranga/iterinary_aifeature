import type { Role } from "../../types/domain";

interface AppHeaderProps {
  role: Role;
  onToggleRole: () => void;
  onHome: () => void;
}

/** Prototype role simulation (context.md §4). The two demo identities are
 *  fixed; switching is a testing affordance, presented deliberately rather
 *  than hidden away. */
const IDENTITY: Record<Role, { name: string; label: string }> = {
  host: { name: "Aman", label: "Host" },
  member: { name: "Kiran", label: "Member" },
};

export function AppHeader({ role, onToggleRole, onHome }: AppHeaderProps) {
  const current = IDENTITY[role];
  const next = IDENTITY[role === "host" ? "member" : "host"];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[color-mix(in_srgb,var(--color-ivory)_88%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-[var(--spacing-gutter)] sm:px-6">
        <button
          onClick={onHome}
          aria-label="JOVI — back to your trips"
          className="text-h3 font-bold tracking-[-0.04em] text-forest"
        >
          JOVI
        </button>

        <button
          onClick={onToggleRole}
          title={`Switch to ${next.name}`}
          className="group flex items-center gap-2.5 rounded-full border border-line bg-paper py-1.5 pl-1.5 pr-4 transition-colors duration-200 hover:border-accent"
        >
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-sage text-micro font-semibold text-forest">
            {current.name[0]}
          </span>
          <span className="text-left leading-tight">
            <span className="block text-small font-medium text-ink">{current.name}</span>
            <span className="block text-micro text-muted-strong">{current.label}</span>
          </span>
        </button>
      </div>
    </header>
  );
}
