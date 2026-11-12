interface AvatarProps {
  name: string;
  size?: "sm" | "md";
  /** Ring in the surface colour, so overlapping avatars read as separate. */
  ringed?: boolean;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + second).toUpperCase();
}

const sizes = {
  sm: "size-7 text-[11px]",
  md: "size-9 text-micro",
} as const;

export function Avatar({ name, size = "md", ringed = false }: AvatarProps) {
  return (
    <span
      title={name}
      aria-label={name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-sage font-semibold text-forest select-none ${sizes[size]} ${ringed ? "ring-2 ring-paper" : ""}`}
    >
      {initials(name)}
    </span>
  );
}

interface AvatarGroupProps {
  names: string[];
  max?: number;
  size?: "sm" | "md";
}

export function AvatarGroup({ names, max = 4, size = "md" }: AvatarGroupProps) {
  const shown = names.slice(0, max);
  const overflow = names.length - shown.length;

  return (
    <span className="flex items-center -space-x-2">
      {shown.map((name) => (
        <Avatar key={name} name={name} size={size} ringed />
      ))}
      {overflow > 0 && (
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-full bg-paper ring-2 ring-paper border border-line font-semibold text-muted-strong ${size === "sm" ? "size-7 text-[11px]" : "size-9 text-micro"}`}
        >
          +{overflow}
        </span>
      )}
    </span>
  );
}
