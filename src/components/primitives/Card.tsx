import type { HTMLAttributes, ReactNode } from "react";

type Elevation = "flat" | "rest" | "lift";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** hero = 26px radius for primary content; card = 22px; compact = 14px for
   *  secondary rows. Different radii encode different importance. */
  shape?: "hero" | "card" | "compact";
  elevation?: Elevation;
  children: ReactNode;
}

const shapes = {
  hero: "rounded-[var(--radius-hero)]",
  card: "rounded-[var(--radius-card)]",
  compact: "rounded-[14px]",
} as const;

const elevations: Record<Elevation, string> = {
  flat: "",
  rest: "shadow-[var(--shadow-rest)]",
  lift: "shadow-[var(--shadow-lift)]",
};

export function Card({
  shape = "card",
  elevation = "rest",
  children,
  className = "",
  ...rest
}: CardProps) {
  return (
    <div
      className={`bg-paper border border-line overflow-hidden ${shapes[shape]} ${elevations[elevation]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
