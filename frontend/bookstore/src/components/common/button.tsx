import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

type Variant = "primary" | "brand" | "secondary" | "outline" | "brand-outline" | "ghost";
type Size = "xs" | "sm" | "md" | "lg";

interface StyleProps {
  variant?: Variant;
  size?: Size;
  className?: string;
}

const variants: Record<Variant, string> = {
  primary: "button-primary text-white",
  brand: "text-white",
  secondary: "bg-sand text-foreground hover:bg-sand-strong",
  outline: "border border-line bg-surface text-foreground hover:border-primary",
  "brand-outline":
    "border border-[#1F4A3C] bg-transparent text-[#1F4A3C] hover:bg-[#1F4A3C]/20 hover:text-[#1F4A3C]",
  ghost: "text-foreground hover:bg-cream",
};

const sizes: Record<Size, string> = {
  // Compact uppercase action used on book cards ("ADD", "ADD TO CART").
  xs: "gap-1 px-2 py-1 text-label font-medium uppercase tracking-[0.55px]",
  sm: "h-9 gap-1.5 px-4 text-meta font-semibold",
  md: "h-10 gap-1 px-7 text-ui font-semibold",
  lg: "h-12 gap-2 px-8 text-ui font-semibold",
};

export function buttonStyles({ variant = "primary", size = "md", className }: StyleProps = {}) {
  return cn(
    "inline-flex items-center justify-center whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & StyleProps) {
  return <button type={type} className={buttonStyles({ variant, size, className })} {...props} />;
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & StyleProps) {
  return <Link className={buttonStyles({ variant, size, className })} {...props} />;
}
