import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

import { cx } from "~/lib/cx";

import { Notice } from "./Notice";

/** What a price panel shows. Pure presentation; callers map API state onto it. */
export type PriceDisplay =
  | { status: "ready"; label: string; amount: string; caption?: ReactNode }
  | { status: "loading"; label: string }
  /** Not enough answers yet; tells the customer what's missing. */
  | { status: "incomplete"; label: string; message: ReactNode }
  /** No price can be offered (e.g. ZIP outside the service area). */
  | { status: "unavailable"; label: string; message: ReactNode }
  | { status: "error"; label: string; message: ReactNode; onRetry?: () => void };

function PriceBody({ price, amountClass }: { price: PriceDisplay; amountClass: string }) {
  switch (price.status) {
    case "ready":
      return (
        <>
          <p className={amountClass}>{price.amount}</p>
          {price.caption && <p className="mt-1 text-help text-muted">{price.caption}</p>}
        </>
      );
    case "loading":
      return (
        <p className="mt-2 flex items-center gap-2 text-help text-muted">
          <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />
          Updating price…
        </p>
      );
    case "incomplete":
    case "unavailable":
      return <p className="mt-2 text-help text-muted">{price.message}</p>;
    case "error":
      return (
        <p className="mt-2 text-help text-champagne-strong">
          {price.message}{" "}
          {price.onRetry && (
            <button type="button" onClick={price.onRetry} className="font-semibold underline underline-offset-4">
              Try again
            </button>
          )}
        </p>
      );
  }
}

export type SummaryRow = { label: string; value: ReactNode };

type EstimateCardProps = {
  rows: readonly SummaryRow[];
  price: PriceDisplay;
  note?: ReactNode;
  title?: string;
};

/** "Your Estimate" card at the end of each questionnaire. */
export function EstimateCard({ rows, price, note, title = "Your Estimate" }: EstimateCardProps) {
  return (
    <section aria-label={title} className="rounded-card border border-border bg-surface p-4">
      <h2 className="border-b border-border pb-3 text-h3 font-normal">{title}</h2>
      <dl className="divide-y divide-border">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-4 py-2.5 text-help">
            <dt className="text-muted">{r.label}</dt>
            <dd className="text-right font-semibold">{r.value}</dd>
          </div>
        ))}
      </dl>
      <div
        aria-live="polite"
        className="mt-3 rounded-control bg-olive-subtle px-4 py-4 text-center"
      >
        <p className="text-caps font-semibold tracking-[0.12em] text-muted uppercase">{price.label}</p>
        <PriceBody price={price} amountClass="mt-1 font-serif text-h1 font-bold text-olive" />
      </div>
      {note && <Notice className="mt-3">{note}</Notice>}
    </section>
  );
}

/** Compact checkout price card shown right under the chosen date and time. */
export function PriceCard({ price, className }: { price: PriceDisplay; className?: string }) {
  return (
    <section
      aria-label={price.label}
      aria-live="polite"
      className={cx("rounded-card border border-champagne/40 bg-olive-subtle p-4", className)}
    >
      <p className="text-caps font-bold tracking-[0.08em] text-champagne-strong uppercase">{price.label}</p>
      <PriceBody price={price} amountClass="mt-1 font-serif text-h2 font-bold text-olive" />
    </section>
  );
}
