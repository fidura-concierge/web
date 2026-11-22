import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router";

import { cx } from "~/lib/cx";

type Variant = "primary" | "secondary";

const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 text-body font-medium " +
  "transition-colors disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-olive text-white hover:bg-olive-hover",
  secondary: "border border-olive bg-surface text-olive hover:bg-olive-subtle",
};

function classes(variant: Variant, block: boolean | undefined, className: string | undefined) {
  return cx(base, variants[variant], block && "w-full", className);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  /** Full width. */
  block?: boolean;
  /** Shows a spinner, blocks clicks and sets aria-busy. */
  loading?: boolean;
  /** Trailing icon, e.g. an arrow. */
  trailing?: ReactNode;
};

export function Button({
  variant = "primary",
  block,
  loading,
  trailing,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={classes(variant, block, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" />}
      {children}
      {!loading && trailing}
    </button>
  );
}

type ButtonLinkProps = LinkProps & { variant?: Variant; block?: boolean; trailing?: ReactNode };

export function ButtonLink({ variant = "primary", block, trailing, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={classes(variant, block, typeof className === "string" ? className : undefined)} {...props}>
      {children}
      {trailing}
    </Link>
  );
}
