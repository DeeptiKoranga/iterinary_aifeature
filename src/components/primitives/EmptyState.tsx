import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  detail: string;
  action?: ReactNode;
}

/** Nothing here yet, said as an invitation rather than an apology. */
export function EmptyState({ icon: Icon, title, detail, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-line px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-sage">
        <Icon strokeWidth={1.5} className="size-6 text-forest" />
      </span>
      <p className="mt-4 text-h3 font-semibold text-ink">{title}</p>
      <p className="mt-1.5 max-w-[42ch] text-small text-muted-strong">{detail}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
