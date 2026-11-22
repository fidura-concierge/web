import { Info } from "lucide-react";
import type { ReactNode } from "react";

import { cx } from "~/lib/cx";

/** Quiet informational note (beige panel, champagne info icon). */
export function Notice({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("flex gap-2.5 rounded-control bg-champagne-subtle p-3 text-help text-muted", className)}>
      <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-champagne" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Small pill label, e.g. "After service". */
export function Badge({ children, className, title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={cx(
        "inline-flex items-center rounded-full border border-champagne/40 bg-champagne-subtle px-2.5 py-0.5 text-caps font-semibold text-champagne-strong",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Marks the site as running on demo prices and availability. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge className={cx("uppercase tracking-wide", className)} title="Prices and availability are demo data">
      Demo
    </Badge>
  );
}
