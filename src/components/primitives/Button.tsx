import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  children: ReactNode;
}

const base =
  "inline-flex items-center justify-center gap-2 font-medium transition-[background-color,color,box-shadow,opacity,transform] hover:-translate-y-0.5 active:translate-y-0 disabled:transform-none duration-200 ease-[var(--ease-calm)] disabled:opacity-45 disabled:cursor-not-allowed";

const variants: Record<Variant, string> = {
  primary: "bg-lime text-ink hover:bg-[color-mix(in_srgb,var(--color-lime)_75%,white)]",
  secondary: "bg-paper text-ink border border-line hover:border-accent",
  ghost: "bg-transparent text-accent hover:bg-sage",
};

const sizes: Record<Size, string> = {
  md: "h-11 px-5 text-body rounded-full",
  lg: "h-13 px-7 text-body rounded-full",
};

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  children,
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`${base} ${variants[variant]} ${sizes[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
