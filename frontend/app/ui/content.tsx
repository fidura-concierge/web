import { Check, ClipboardCheck } from "lucide-react";
import type { ReactNode } from "react";

import { cx } from "~/lib/cx";
import { useRouteFocus } from "~/lib/focus";

/** One label/value line of a summary. */
export type Row = { label: string; value: ReactNode };

/** Label/value rows for booking details (confirmation). */
export function DetailList({ rows, className }: { rows: readonly Row[]; className?: string }) {
  return (
    <dl className={cx("divide-y divide-border", className)}>
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4 py-3 text-help">
          <dt className="text-muted">{r.label}</dt>
          <dd className="text-right font-semibold break-words">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

type StatusHeroProps = {
  title: string;
  subtitle?: ReactNode;
  /** "confirmed" shows a check; "received" a clipboard check for requests under review. */
  tone?: "confirmed" | "received";
};

/** Top of the post-submit page. */
export function StatusHero({ title, subtitle, tone = "confirmed" }: StatusHeroProps) {
  const Icon = tone === "confirmed" ? Check : ClipboardCheck;
  const headingRef = useRouteFocus<HTMLHeadingElement>();
  return (
    <div className="text-center">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-olive-subtle">
        <Icon aria-hidden className="size-8 text-olive" strokeWidth={2} />
      </span>
      <h1 ref={headingRef} tabIndex={-1} className="mt-4 text-h1 font-bold outline-none">
        {title}
      </h1>
      {subtitle && <p className="mt-2 text-help text-muted">{subtitle}</p>}
    </div>
  );
}

/** Centered single column at phone width; content stays readable on wider screens. */
export function PageContainer({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cx("mx-auto w-full max-w-[480px] px-4 pt-6 pb-12", className)}>{children}</main>;
}

/** Page title + subtitle used at the top of questionnaire and checkout pages. */
export function PageHeading({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  const headingRef = useRouteFocus<HTMLHeadingElement>();
  return (
    <div className="mb-5">
      <h1 ref={headingRef} tabIndex={-1} className="text-h1 font-bold outline-none">
        {title}
      </h1>
      {subtitle && <p className="mt-1 text-help text-muted">{subtitle}</p>}
    </div>
  );
}
