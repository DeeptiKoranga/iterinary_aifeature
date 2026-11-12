export interface TabItem<T extends string> {
  id: T;
  label: string;
}

interface TabsProps<T extends string> {
  items: readonly TabItem<T>[];
  active: T;
  onChange: (id: T) => void;
  /** Accessible name for the tablist, e.g. "Preference view". */
  label: string;
}

export function Tabs<T extends string>({ items, active, onChange, label }: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex gap-1 rounded-[var(--radius-control)] border border-line bg-paper p-1"
    >
      {items.map((item) => {
        const selected = item.id === active;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.id)}
            className={`rounded-[var(--radius-control-sm)] px-4 py-2 text-small font-medium transition-colors duration-200 ${
              selected ? "bg-forest text-paper" : "text-muted-strong hover:text-ink"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
